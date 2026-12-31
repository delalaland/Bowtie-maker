import { useCallback, useEffect, useMemo, useState } from 'react'
import { toPng, toJpeg } from 'html-to-image'
import * as XLSX from 'xlsx'
import {
  addEdge,
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  Handle,
  Position,
  MarkerType,
  useEdgesState,
  useNodesState,
  type Connection,
  type NodeProps,
} from '@xyflow/react'
import {
  Activity,
  Download,
  Plus,
  ShieldCheck,
  Trash2,
  FolderKanban,
  ArrowLeft,
  FolderOpen,
  Pencil,
} from 'lucide-react'
import type {
  BowtieElementType,
  BowtieNode,
  BowtieEdge,
  EscalationFactor,
  EscalationFactorControl,
} from './types'
import { elementLabels } from './types'

const STORAGE_KEY = 'bowtie-studio-project'
const PROJECTS_KEY = 'bowtie-studio-projects'

type Project = {
  id: string
  name: string
  nodes: BowtieNode[]
  edges: BowtieEdge[]
  createdAt: string
  updatedAt: string
}
type CustomNodeData = {
  label: string
  elementType: BowtieElementType
  visualRole?: 'escalation_factor' | 'escalation_control'
}


function BowtieCustomNode({ data }: NodeProps) {
  const nodeData = data as CustomNodeData

  const nodeClass = nodeData.visualRole
    ? nodeData.visualRole
    : nodeData.elementType

  return (
    <div className={`custom-bowtie-node ${nodeClass}`}>
      {/* Koneksi masuk dari kiri */}
      <Handle
        type="target"
        position={Position.Left}
        id="left"
      />

      {/* Koneksi masuk dari atas */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
      />

      <div className="custom-node-content">
        {nodeData.label}
      </div>

      {/* Koneksi keluar ke kanan */}
      <Handle
        type="source"
        position={Position.Right}
        id="right"
      />

      {/* Koneksi keluar ke bawah */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
      />
    </div>
  )
}
const nodeTypes = {
  bowtie: BowtieCustomNode,
}

function calculateRiskLevel(score: number) {
  if (score <= 4) return 'Low'
  if (score <= 9) return 'Medium'
  if (score <= 16) return 'High'
  return 'Extreme'
}

function getRiskColor(score: number) {
  if (score <= 4) return '#22c55e'
  if (score <= 9) return '#eab308'
  if (score <= 16) return '#f97316'
  return '#ef4444'
}


const initialNodes: BowtieNode[] = [
  {
    id: 'hazard-1',
    type: 'bowtie',
    position: { x: 50, y: 250 },
    data: {
      label: 'Hydrocarbon Inventory',
      elementType: 'hazard',
      description: 'Flammable hydrocarbons contained in process equipment.',
    },
  },
  {
    id: 'threat-1',
    type: 'bowtie',
    position: { x: 320, y: 120 },
    data: {
      label: 'Internal Corrosion',
      elementType: 'threat',
    },
  },
  {
    id: 'pb-1',
    type: 'bowtie',
    position: { x: 590, y: 120 },
    data: {
      label: 'Corrosion Monitoring',
      elementType: 'preventive_barrier',
    },
  },
  {
    id: 'top-1',
    type: 'default',
    position: { x: 860, y: 250 },
    data: {
      label: 'Loss of Containment',
      elementType: 'top_event',
    },
  },
  {
    id: 'mb-1',
    type: 'default',
    position: { x: 1130, y: 120 },
    data: {
      label: 'Emergency Shutdown',
      elementType: 'mitigative_barrier',
    },
  },
  {
    id: 'con-1',
    type: 'default',
    position: { x: 1400, y: 250 },
    data: {
      label: 'Fire or Explosion',
      elementType: 'consequence',
    },
  },
]

const initialEdges: BowtieEdge[] = [
  {
  id: 'e1',
  source: 'hazard-1',
  sourceHandle: 'right',
  target: 'threat-1',
  targetHandle: 'left',
  type: 'smoothstep',
},
  {
    id: 'e2',
    source: 'threat-1',
    sourceHandle: 'right',
    target: 'pb-1',
    targetHandle: 'left',
    type: 'smoothstep',
  },
  {
    id: 'e3',
    source: 'pb-1',
    sourceHandle: 'right',
    target: 'top-1',
    targetHandle: 'left',
    type: 'smoothstep',
  },
  {
    id: 'e4',
    source: 'top-1',
    sourceHandle: 'right',
    target: 'mb-1',
    targetHandle: 'left',
    type: 'smoothstep',
  },
  {
    id: 'e5',
    source: 'mb-1',
    sourceHandle: 'right',
    target: 'con-1',
    targetHandle: 'left',
    type: 'smoothstep',
  },
]

const palette: { type: BowtieElementType; color: string }[] = [
  { type: 'hazard', color: '#64748b' },
  { type: 'threat', color: '#2563eb' },
  { type: 'preventive_barrier', color: '#0f766e' },
  { type: 'top_event', color: '#dc2626' },
  { type: 'mitigative_barrier', color: '#0f766e' },
  { type: 'consequence', color: '#d97706' },
]

function createProject(name: string, nodes: BowtieNode[] = [], edges: BowtieEdge[] = []): Project {
  const now = new Date().toISOString()

  return {
    id: crypto.randomUUID(),
    name,
    nodes,
    edges,
    createdAt: now,
    updatedAt: now,
  }
}

function loadProjects(): Project[] {
  try {
    const savedProjects = localStorage.getItem(PROJECTS_KEY)

    if (savedProjects) {
      const parsed = JSON.parse(savedProjects) as Project[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }

    // Migrate the previous single-project storage
    const oldProject = localStorage.getItem(STORAGE_KEY)

    if (oldProject) {
      const parsed = JSON.parse(oldProject)
      const migrated = createProject(
        parsed.projectName || 'Hydrocarbon Loss of Containment',
        parsed.nodes || initialNodes,
        parsed.edges || initialEdges,
      )

      localStorage.setItem(PROJECTS_KEY, JSON.stringify([migrated]))
      return [migrated]
    }
  } catch (error) {
    console.error('Could not load projects:', error)
  }

  return [
    createProject(
      'Hydrocarbon Loss of Containment',
      initialNodes,
      initialEdges,
    ),
  ]
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(loadProjects)
  const [activeProjectId, setActiveProjectId] = useState(() => {
    const saved = loadProjects()
    return saved[0]?.id ?? ''
  })

const updateRiskAssessment = (
  nodeId: string,
  riskType: 'initialRisk' | 'residualRisk',
  field: 'likelihood' | 'consequence',
  value: number,
) => {
  setNodes((currentNodes) =>
    currentNodes.map((node) => {
      if (node.id !== nodeId) return node

      const currentRisk = node.data[riskType] ?? {
        likelihood: 1,
        consequence: 1,
      }

      return {
        ...node,
        data: {
          ...node.data,
          [riskType]: {
            ...currentRisk,
            [field]: value,
          },
        },
      }
    }),
  )
}

  const activeProject = projects.find((project) => project.id === activeProjectId)

  const [page, setPage] = useState<'editor' | 'projects'>('editor')

  const [nodes, setNodes, onNodesChange] = useNodesState(
    activeProject?.nodes ?? initialNodes,
  )

  const [edges, setEdges, onEdgesChange] = useEdgesState(
    activeProject?.edges ?? initialEdges,
  )

  const [projectName, setProjectName] = useState(
    activeProject?.name ?? 'Hydrocarbon Loss of Containment',
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
const [activeRiskType, setActiveRiskType] = useState<
  'initialRisk' | 'residualRisk'
>('initialRisk')
  const selectedNode = useMemo(
    () => nodes.find((node) => node.id === selectedId),
    [nodes, selectedId],
  )
// Generate visual Escalation Factor dan Control

const displayNodes = useMemo(() => {
  const escalationNodes: BowtieNode[] = []

  nodes.forEach((barrier) => {
    const factors = barrier.data.escalationFactors ?? []

    let verticalOffset = 0

    factors.forEach((factor) => {
      const factorNodeId = `ef-${barrier.id}-${factor.id}`

      const factorX = barrier.position.x + 220
      const factorY = barrier.position.y + verticalOffset

      // Escalation Factor
      escalationNodes.push({
        id: factorNodeId,
        type: 'bowtie',
        position: {
          x: factorX,
          y: factorY,
        },
        data: {
          label: factor.label,
          elementType: barrier.data.elementType,
          visualRole: 'escalation_factor',
          barrierId: barrier.id,
          factorId: factor.id,
        },
        draggable: false,
      })

      // Escalation Control
      factor.controls.forEach((control, controlIndex) => {
        const controlNodeId =
          `ec-${barrier.id}-${factor.id}-${control.id}`

        escalationNodes.push({
          id: controlNodeId,
          type: 'bowtie',
          position: {
            x: factorX,
            y: factorY + 95 + controlIndex * 85,
          },
          data: {
            label: control.label,
            elementType: barrier.data.elementType,
            visualRole: 'escalation_control',
            barrierId: barrier.id,
            factorId: factor.id,
            controlId: control.id,
          },
          draggable: false,
        })
      })

      // Reserve vertical space for the next Factor
      verticalOffset += Math.max(
        190,
        95 + factor.controls.length * 85 + 35,
      )
    })
  })

  return [...nodes, ...escalationNodes]
}, [nodes])


// Generate garis koneksi visual Escalation Factor dan Control
const displayEdges = useMemo(() => {
  const escalationEdges: BowtieEdge[] = []

  nodes.forEach((barrier) => {
    const factors = barrier.data.escalationFactors ?? []

    factors.forEach((factor) => {
      const factorNodeId = `ef-${barrier.id}-${factor.id}`

      // Barrier menuju Escalation Factor
      escalationEdges.push({
        id: `edge-${barrier.id}-${factorNodeId}`,
        source: barrier.id,
        sourceHandle: 'right',
        target: factorNodeId,
        targetHandle: 'left',
        type: 'smoothstep',
        style: {
          stroke: '#d97706',
          strokeWidth: 2,
        },
      })

      factor.controls.forEach((control) => {
        const controlNodeId =
          `ec-${barrier.id}-${factor.id}-${control.id}`

        // Escalation Factor menuju Escalation Control
        escalationEdges.push({
          id: `edge-${factorNodeId}-${controlNodeId}`,
          source: factorNodeId,
          sourceHandle: 'bottom',
          target: controlNodeId,
          targetHandle: 'top',
          type: 'smoothstep',
          style: {
            stroke: '#7c5cc4',
            strokeWidth: 2,
          },
        })
      })
    })
  })

  return [...edges, ...escalationEdges]
}, [nodes, edges])
  // Save all projects
  useEffect(() => {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects))
  }, [projects])

  // Auto save active project
  useEffect(() => {
    if (!activeProjectId) return

    setProjects((current) =>
      current.map((project) =>
        project.id === activeProjectId
          ? {
              ...project,
              name: projectName,
              nodes,
              edges,
              updatedAt: new Date().toISOString(),
            }
          : project,
      ),
    )
  }, [activeProjectId, projectName, nodes, edges])

  const openProject = (project: Project) => {
    setActiveProjectId(project.id)
    setProjectName(project.name)
    setNodes(project.nodes)
    setEdges(project.edges)
    setSelectedId(null)
    setPage('editor')
  }

  const newProject = () => {
    const project = createProject('Untitled BowTie Project')

    setProjects((current) => [...current, project])
    setActiveProjectId(project.id)
    setProjectName(project.name)
    setNodes([])
    setEdges([])
    setSelectedId(null)
    setPage('editor')
  }

  const renameProject = (project: Project) => {
    const newName = window.prompt('Enter new project name:', project.name)

    if (!newName?.trim()) return

    setProjects((current) =>
      current.map((item) =>
        item.id === project.id
          ? { ...item, name: newName.trim(), updatedAt: new Date().toISOString() }
          : item,
      ),
    )

    if (project.id === activeProjectId) {
      setProjectName(newName.trim())
    }
  }

  const deleteProject = (project: Project) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?`,
    )

    if (!confirmed) return

    const remaining = projects.filter((item) => item.id !== project.id)

    if (remaining.length === 0) {
      const fresh = createProject('Untitled BowTie Project')
      setProjects([fresh])
      setActiveProjectId(fresh.id)
      setProjectName(fresh.name)
      setNodes([])
      setEdges([])
    } else {
      setProjects(remaining)

      if (project.id === activeProjectId) {
        openProject(remaining[0])
      }
    }

    setSelectedId(null)
  }

  const onConnect = useCallback(
  (connection: Connection) => {
    const sourceNode = nodes.find(
      (node) => node.id === connection.source,
    )

    const targetNode = nodes.find(
      (node) => node.id === connection.target,
    )

    let edgeColor = '#64748b'

    if (sourceNode && targetNode) {
      const sourceType = sourceNode.data.elementType
      const targetType = targetNode.data.elementType

      if (
        sourceType === 'threat' &&
        targetType === 'preventive_barrier'
      ) {
        edgeColor = '#0d9488'
      } else if (
        sourceType === 'top_event' &&
        targetType === 'mitigative_barrier'
      ) {
        edgeColor = '#7c5cc4'
      } else if (
        sourceType === 'hazard' &&
        targetType === 'threat'
      ) {
        edgeColor = '#d97706'
      } else if (
        sourceType === 'mitigative_barrier' &&
        targetType === 'consequence'
      ) {
        edgeColor = '#3976c5'
      } else if (
        sourceType === 'preventive_barrier' &&
        targetType === 'top_event'
      ) {
        edgeColor = '#0d9488'
      }
    }

    setEdges((current) =>
      addEdge(
        {
          ...connection,
          type: 'smoothstep',
          animated: false,
          style: {
            stroke: edgeColor,
            strokeWidth: 2.5,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: edgeColor,
            width: 18,
            height: 18,
          },
        },
        current,
      ),
    )
  },
  [nodes, setEdges],
)

 

const addElement = (elementType: BowtieElementType) => {
  // Persyaratan sebelum menambahkan barrier
  const hasThreat = nodes.some(
    (node) => node.data.elementType === 'threat',
  )

  const hasConsequence = nodes.some(
    (node) => node.data.elementType === 'consequence',
  )

  if (
    (elementType === 'preventive_barrier' ||
      elementType === 'mitigative_barrier') &&
    (!hasThreat || !hasConsequence)
  ) {
    window.alert(
      'Please create at least one Threat and one Consequence before adding barriers.',
    )
    return
  }

  const id = `${elementType}-${Date.now()}`

  const newNode: BowtieNode = {
    id,
    type: 'bowtie',
    position: { x: 0, y: 0 },
    data: {
      label: `New ${elementLabels[elementType].toLowerCase()}`,
      elementType,
    },
  }

  const updatedNodes = [...nodes, newNode]

  // Posisi horizontal setiap jenis elemen
  const layoutX: Record<BowtieElementType, number> = {
    hazard: 40,
    threat: 300,
    preventive_barrier: 570,
    top_event: 840,
    mitigative_barrier: 1110,
    consequence: 1380,
  }

  // Titik tengah diagram
  const centerY = 250
  const spacing = 150

  // Menyusun node secara otomatis dan seimbang
  const layoutNodes = updatedNodes.map((node) => {
    const type = node.data.elementType

    const sameTypeNodes = updatedNodes.filter(
      (item) => item.data.elementType === type,
    )

    const index = sameTypeNodes.findIndex(
      (item) => item.id === node.id,
    )

    let y = centerY

    if (
      type !== 'hazard' &&
      type !== 'top_event'
    ) {
      y =
        centerY +
        (index - (sameTypeNodes.length - 1) / 2) *
          spacing
    }

    return {
      ...node,
      position: {
        x: layoutX[type],
        y,
      },
    }
  })

  setNodes(layoutNodes)

  // Mengambil kelompok node berdasarkan jenisnya
  const getGroup = (type: BowtieElementType) =>
    layoutNodes.filter(
      (node) => node.data.elementType === type,
    )

  const hazards = getGroup('hazard')
  const threats = getGroup('threat')
  const preventive = getGroup('preventive_barrier')
  const topEvents = getGroup('top_event')
  const mitigative = getGroup('mitigative_barrier')
  const consequences = getGroup('consequence')

  const automaticEdges: BowtieEdge[] = []
  const addAutomaticEdge = (
  source: string,
  target: string,
) => {
  const edgeId = `auto-${source}-${target}`

  if (
    !automaticEdges.some((edge) => edge.id === edgeId)
  ) {
        automaticEdges.push({
      id: edgeId,
      source,
      sourceHandle: 'right',
      target,
      targetHandle: 'left',
      type: 'smoothstep',
      style: {
        stroke: '#0d9488',
        strokeWidth: 2,
      },
    })
  }
}

  // Hazard menuju seluruh Threat
  hazards.forEach((hazard) => {
    threats.forEach((threat) => {
      addAutomaticEdge(hazard.id, threat.id)
    })
  })

  // Threat menuju Preventive Barrier
  threats.forEach((threat, index) => {
    if (preventive.length > 0) {
      const barrier =
        preventive[Math.min(index, preventive.length - 1)]

      addAutomaticEdge(threat.id, barrier.id)
    } else {
      topEvents.forEach((top) => {
        addAutomaticEdge(threat.id, top.id)
      })
    }
  })

  // Preventive Barrier menuju Top Event
  preventive.forEach((barrier) => {
    topEvents.forEach((top) => {
      addAutomaticEdge(barrier.id, top.id)
    })
  })

  // Top Event menuju Mitigative Barrier
  if (mitigative.length > 0) {
    topEvents.forEach((top) => {
      mitigative.forEach((barrier) => {
        addAutomaticEdge(top.id, barrier.id)
      })
    })

    // Mitigative Barrier menuju Consequence
    mitigative.forEach((barrier, index) => {
      if (consequences.length > 0) {
        const consequence =
          consequences[
            Math.min(index, consequences.length - 1)
          ]

        addAutomaticEdge(barrier.id, consequence.id)
      }
    })
  } else {
    // Jika belum ada Mitigative Barrier
    topEvents.forEach((top) => {
      consequences.forEach((consequence) => {
        addAutomaticEdge(top.id, consequence.id)
      })
    })
  }

  setEdges(automaticEdges)
  setSelectedId(id)
}

  const updateSelected = (field: 'label' | 'description', value: string) => {
    if (!selectedId) return

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? { ...node, data: { ...node.data, [field]: value } }
          : node,
      ),
    )
  }

  // Add a new escalation factor
  const addEscalationFactor = () => {
    if (!selectedId) return

    const newFactor: EscalationFactor = {
      id: crypto.randomUUID(),
      label: 'New escalation factor',
      description: '',
      controls: [],
    }

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? {
              ...node,
              data: {
                ...node.data,
                escalationFactors: [
                  ...(node.data.escalationFactors ?? []),
                  newFactor,
                ],
              },
            }
          : node,
      ),
    )
  }

  // Update escalation factor
  const updateEscalationFactor = (
    factorId: string,
    field: 'label' | 'description',
    value: string,
  ) => {
    if (!selectedId) return

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? {
              ...node,
              data: {
                ...node.data,
                escalationFactors: (node.data.escalationFactors ?? []).map(
                  (factor) =>
                    factor.id === factorId
                      ? { ...factor, [field]: value }
                      : factor,
                ),
              },
            }
          : node,
      ),
    )
  }

  // Delete escalation factor
  const deleteEscalationFactor = (factorId: string) => {
    if (!selectedId) return

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? {
              ...node,
              data: {
                ...node.data,
                escalationFactors: (node.data.escalationFactors ?? []).filter(
                  (factor) => factor.id !== factorId,
                ),
              },
            }
          : node,
      ),
    )
  }

  // Add escalation factor control
  const addEscalationControl = (factorId: string) => {
    if (!selectedId) return

    const newControl: EscalationFactorControl = {
      id: crypto.randomUUID(),
      label: 'New escalation control',
      description: '',
    }

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? {
              ...node,
              data: {
                ...node.data,
                escalationFactors: (node.data.escalationFactors ?? []).map(
                  (factor) =>
                    factor.id === factorId
                      ? {
                          ...factor,
                          controls: [...factor.controls, newControl],
                        }
                      : factor,
                ),
              },
            }
          : node,
      ),
    )
  }

  // Update escalation factor control
  const updateEscalationControl = (
    factorId: string,
    controlId: string,
    value: string,
  ) => {
    if (!selectedId) return

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? {
              ...node,
              data: {
                ...node.data,
                escalationFactors: (node.data.escalationFactors ?? []).map(
                  (factor) =>
                    factor.id === factorId
                      ? {
                          ...factor,
                          controls: factor.controls.map((control) =>
                            control.id === controlId
                              ? { ...control, label: value }
                              : control,
                          ),
                        }
                      : factor,
                ),
              },
            }
          : node,
      ),
    )
  }

  // Delete escalation factor control
  const deleteEscalationControl = (
    factorId: string,
    controlId: string,
  ) => {
    if (!selectedId) return

    setNodes((current) =>
      current.map((node) =>
        node.id === selectedId
          ? {
              ...node,
              data: {
                ...node.data,
                escalationFactors: (node.data.escalationFactors ?? []).map(
                  (factor) =>
                    factor.id === factorId
                      ? {
                          ...factor,
                          controls: factor.controls.filter(
                            (control) => control.id !== controlId,
                          ),
                        }
                      : factor,
                ),
              },
            }
          : node,
      ),
    )
  }

  const deleteSelected = () => {
  if (!selectedId) return

  // Menghapus node yang dipilih
  const remainingNodes = nodes.filter(
    (node) => node.id !== selectedId,
  )

  // Mengatur posisi horizontal setiap jenis elemen
  const layoutX: Record<BowtieElementType, number> = {
    hazard: 40,
    threat: 300,
    preventive_barrier: 570,
    top_event: 840,
    mitigative_barrier: 1110,
    consequence: 1380,
  }

  const centerY = 250
  const spacing = 150

  // Menyusun ulang posisi node secara otomatis
  const layoutNodes = remainingNodes.map((node) => {
    const type = node.data.elementType

    const sameTypeNodes = remainingNodes.filter(
      (item) => item.data.elementType === type,
    )

    const index = sameTypeNodes.findIndex(
      (item) => item.id === node.id,
    )

    const y =
      centerY +
      (index - (sameTypeNodes.length - 1) / 2) * spacing

    return {
      ...node,
      position: {
        x: layoutX[type],
        y,
      },
    }
  })

  setNodes(layoutNodes)

  // Menghapus hubungan yang terhubung dengan node terhapus
  setEdges((current) =>
    current.filter(
      (edge) =>
        edge.source !== selectedId &&
        edge.target !== selectedId,
    ),
  )

  setSelectedId(null)
}

  const exportProject = () => {
    const payload = {
      projectName,
      nodes,
      edges,
      exportedAt: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })

    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')

    anchor.href = url
    anchor.download = `${projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.json`

    anchor.click()
    URL.revokeObjectURL(url)
  }
  const exportDiagramPNG = async () => {
  const diagram = document.querySelector(
    '.react-flow__viewport',
  ) as HTMLElement | null

  if (!diagram) return

  try {
    const dataUrl = await toPng(diagram, {
      backgroundColor: '#ffffff',
      pixelRatio: 2,
    })

    const anchor = document.createElement('a')
    anchor.href = dataUrl
    anchor.download = `${projectName}-BowTie.png`
    anchor.click()
  } catch (error) {
    console.error('PNG export failed:', error)
    alert('Failed to export PNG.')
  }
}

  const exportDiagramJPG = async () => {
    const diagram = document.querySelector(
      '.react-flow__viewport',
    ) as HTMLElement | null

    if (!diagram) return

    try {
      const dataUrl = await toJpeg(diagram, {
        backgroundColor: '#ffffff',
        quality: 0.95,
        pixelRatio: 2,
      })

      const anchor = document.createElement('a')
      anchor.href = dataUrl
      anchor.download = `${projectName}-BowTie.jpg`
      anchor.click()
    } catch (error) {
      console.error('JPG export failed:', error)
      alert('Failed to export JPG.')
    }
  }
const exportExcel = () => {
  const workbook = XLSX.utils.book_new()

  // Sheet 1: BowTie Elements
  const elementData = nodes.map((node) => ({
    ID: node.id,
    Element: node.data.elementType,
    Name: node.data.label,
    Description: node.data.description ?? '',
    PositionX: node.position.x,
    PositionY: node.position.y,
  }))

  const elementSheet = XLSX.utils.json_to_sheet(elementData)

  XLSX.utils.book_append_sheet(
    workbook,
    elementSheet,
    'BowTie Elements',
  )

  // Sheet 2: Connections
  const connectionData = edges.map((edge) => ({
    ID: edge.id,
    Source: edge.source,
    Target: edge.target,
    SourceHandle: edge.sourceHandle ?? '',
    TargetHandle: edge.targetHandle ?? '',
  }))

  const connectionSheet = XLSX.utils.json_to_sheet(connectionData)

  XLSX.utils.book_append_sheet(
    workbook,
    connectionSheet,
    'Connections',
  )

  // Sheet 3: Risk Assessment
  const riskData = nodes.map((node) => ({
    Element: node.data.label,
    InitialLikelihood: node.data.initialRisk?.likelihood ?? '',
    InitialConsequence: node.data.initialRisk?.consequence ?? '',
    InitialScore:
      node.data.initialRisk
        ? node.data.initialRisk.likelihood *
          node.data.initialRisk.consequence
        : '',
    ResidualLikelihood: node.data.residualRisk?.likelihood ?? '',
    ResidualConsequence: node.data.residualRisk?.consequence ?? '',
    ResidualScore:
      node.data.residualRisk
        ? node.data.residualRisk.likelihood *
          node.data.residualRisk.consequence
        : '',
  }))

  const riskSheet = XLSX.utils.json_to_sheet(riskData)

  XLSX.utils.book_append_sheet(
    workbook,
    riskSheet,
    'Risk Assessment',
  )

  // Sheet 4: Escalation Factors
  const escalationData = nodes.flatMap((node) =>
    (node.data.escalationFactors ?? []).flatMap((factor) =>
      factor.controls.length > 0
        ? factor.controls.map((control) => ({
            Barrier: node.data.label,
            Factor: factor.label,
            FactorDescription: factor.description ?? '',
            Control: control.label,
            ControlDescription: control.description ?? '',
          }))
        : [{
            Barrier: node.data.label,
            Factor: factor.label,
            FactorDescription: factor.description ?? '',
            Control: '',
            ControlDescription: '',
          }],
    ),
  )

  const escalationSheet = XLSX.utils.json_to_sheet(escalationData)

    XLSX.utils.book_append_sheet(
      workbook,
      escalationSheet,
      'Escalation Factors',
    )

    XLSX.writeFile(
      workbook,
      `${projectName}-BowTie-Assessment.xlsx`,
    )
  }
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><ShieldCheck size={21} /></div>
          <div>
            <strong>BowTie Studio</strong>
            <span>RISK ANALYSIS WORKSPACE</span>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <button
          className={`nav-item ${page === 'editor' ? 'active' : ''}`}
          onClick={() => setPage('editor')}
        >
          <Activity size={17} /> BowTie Editor
        </button>

        <button
          className={`nav-item ${page === 'projects' ? 'active' : ''}`}
          onClick={() => setPage('projects')}
        >
          <FolderKanban size={17} /> My Projects
        </button>

        <div className="sidebar-bottom">
          <div className="avatar">HS</div>
          <div>
            <strong>HSE Workspace</strong>
            <span>Local workspace</span>
          </div>
        </div>
      </aside>

      <section className="main-area">
        {page === 'projects' ? (
          <section style={{ padding: '32px', width: '100%' }}>
            <header className="topbar">
              <div>
                <div className="eyebrow">WORKSPACE / PROJECT MANAGEMENT</div>
                <h1>My Projects</h1>
                <p style={{ color: '#64748b' }}>
                  Manage your BowTie risk assessment projects.
                </p>
              </div>

              <button className="primary-button" onClick={newProject}>
                <Plus size={16} /> New Project
              </button>
            </header>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '20px',
                marginTop: '28px',
              }}
            >
              {projects.map((project) => (
                <div
                  key={project.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '20px',
                    boxShadow: '0 2px 8px rgba(15,23,42,0.04)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <FolderOpen size={25} color="#2563eb" />
                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                      {project.nodes.length} elements
                    </span>
                  </div>

                  <h3 style={{ marginTop: '20px', color: '#172033' }}>
                    {project.name}
                  </h3>

                  <p style={{ fontSize: '12px', color: '#64748b' }}>
                    Last updated: {new Date(project.updatedAt).toLocaleString()}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      gap: '8px',
                      marginTop: '20px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      className="primary-button"
                      onClick={() => openProject(project)}
                    >
                      <FolderOpen size={14} /> Open
                    </button>

                    <button
                      className="nav-item"
                      onClick={() => renameProject(project)}
                      title="Rename project"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      className="delete-button"
                      onClick={() => deleteProject(project)}
                      title="Delete project"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <>
                        <header className="topbar">
              <div>
                <div className="eyebrow">RISK MANAGEMENT / EDITOR</div>
                <h1>BowTie workspace</h1>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  className="nav-item"
                  onClick={() => setPage('projects')}
                >
                  <ArrowLeft size={15} /> My Projects
                </button>

                <button
                  className="nav-item"
                  onClick={exportProject}
                >
                  <Download size={16} /> Export JSON
                </button>

                <button
                  className="nav-item"
                  onClick={exportDiagramPNG}
                >
                  <Download size={16} /> Export PNG
                </button>

                <button
                  className="nav-item"
                  onClick={exportDiagramJPG}
                >
                  <Download size={16} /> Export JPG
                </button>

                <button
                  className="primary-button"
                  onClick={exportExcel}
                >
                  <Download size={16} /> Export Excel
                </button>
              </div>
            </header>
            <section className="project-strip">
              <div>
                <label htmlFor="project-name">PROJECT NAME</label>
                <input
                  id="project-name"
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                />
              </div>
              <div className="status-pill"><span /> Auto saved locally</div>
            </section>

            <div className="editor-layout">
              <section className="canvas-panel">
                <div className="canvas-heading">
                  <div>
                    <strong>BowTie diagram</strong>
                    <span>
                      Drag elements to arrange · Connect handles to create relationships
                    </span>
                  </div>
                  <span className="zoom-hint">INTERACTIVE CANVAS</span>
                </div>

                <div className="flow-canvas">
                  <div className="diagram-guides">
                    <span>THREATS & PREVENTION</span>
                    <span>TOP EVENT</span>
                    <span>CONSEQUENCES & MITIGATION</span>
                  </div>

                  <ReactFlow
                    nodes={displayNodes}
                    edges={displayEdges}
                    nodeTypes={nodeTypes}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onNodeClick={(_, node) => setSelectedId((node.data as { barrierId?: string }).barrierId ?? node.id,)
                    }
                    onPaneClick={() => setSelectedId(null)}
                    fitView
                    minZoom={0.15}
                    defaultEdgeOptions={{
                      type: 'smoothstep',
                      animated: false,
                      style: {
                        strokeWidth: 2.5,
                        stroke: '#64748b',
                      },
                      markerEnd: {
                        type: MarkerType.ArrowClosed,
                        color: '#64748b',
                        width: 18,
                        height: 18,
                      },
                    }}
                  >
                    <Background color="#dbe3ec" gap={22} />
                    <MiniMap pannable zoomable />
                    <Controls />
                  </ReactFlow>
                </div>
              </section>

              
              <aside className="properties-panel">
                <div className="panel-heading">
                  <strong>Elements</strong>
                  <span>Add to diagram</span>
                </div>

                <div className="element-list">
                  {palette.map(({ type, color }) => (
                    <button
                      className="add-element"
                      key={type}
                      onClick={() => addElement(type)}
                    >
                      <span
                        className="element-dot"
                        style={{ background: color }}
                      />
                      {elementLabels[type]}
                      <Plus size={15} />
                    </button>
                  ))}
                </div>

                <div className="panel-divider" />

                <div className="panel-heading">
                  <strong>Properties</strong>
                  <span>{selectedNode ? 'Selected element' : 'Select a node'}</span>
                </div>

                {selectedNode ? (
                  <div className="property-form">
                    <label>ELEMENT TYPE</label>
                    <div className="type-readonly">
                      {elementLabels[selectedNode.data.elementType]}
                    </div>

                    <label htmlFor="element-label">NAME</label>
                    <input
                      id="element-label"
                      value={selectedNode.data.label}
                      onChange={(event) =>
                        updateSelected('label', event.target.value)
                      }
                    />

                    <label htmlFor="element-description">DESCRIPTION</label>
                    <textarea
                      id="element-description"
                      rows={4}
                      value={selectedNode.data.description ?? ''}
                      onChange={(event) =>
                        updateSelected('description', event.target.value)
                      }
                      placeholder="Add a short description..."
                    />

                    {/* Escalation Factor Section */}
                    {(
                      selectedNode.data.elementType === 'preventive_barrier' ||
                      selectedNode.data.elementType === 'mitigative_barrier'
                    ) && (
                      <div className="escalation-section">
                        <div className="panel-divider" />

                        <div className="panel-heading">
                          <strong>Escalation Factors</strong>
                          <span>
                            {selectedNode.data.escalationFactors?.length ?? 0} Factors
                          </span>
                        </div>

                        {(selectedNode.data.escalationFactors ?? []).map((factor) => (
                          <div className="escalation-card" key={factor.id}>
                            <label>FACTOR NAME</label>

                            <input
                              value={factor.label}
                              onChange={(event) =>
                                updateEscalationFactor(
                                  factor.id,
                                  'label',
                                  event.target.value,
                                )
                              }
                            />

                            <label>FACTOR DESCRIPTION</label>

                            <textarea
                              rows={2}
                              value={factor.description ?? ''}
                              onChange={(event) =>
                                updateEscalationFactor(
                                  factor.id,
                                  'description',
                                  event.target.value,
                                )
                              }
                              placeholder="Describe the escalation factor..."
                            />

                            <button
                              className="delete-button"
                              onClick={() => deleteEscalationFactor(factor.id)}
                            >
                              <Trash2 size={14} /> Delete Factor
                            </button>

                            <div className="panel-divider" />

                            <div className="panel-heading">
                              <strong>Escalation Controls</strong>
                              <span>{factor.controls.length} Controls</span>
                            </div>

                            {factor.controls.map((control) => (
                              <div className="escalation-control" key={control.id}>
                                <label>CONTROL NAME</label>

                                <input
                                  value={control.label}
                                  onChange={(event) =>
                                    updateEscalationControl(
                                      factor.id,
                                      control.id,
                                      event.target.value,
                                    )
                                  }
                                />

                                <button
                                  className="delete-button"
                                  onClick={() =>
                                    deleteEscalationControl(factor.id, control.id)
                                  }
                                >
                                  <Trash2 size={14} /> Delete Control
                                </button>
                              </div>
                            ))}

                            <button
                              className="add-element"
                              onClick={() => addEscalationControl(factor.id)}
                            >
                              <Plus size={15} /> Add Control
                            </button>
                          </div>
                        ))}

                        <button
                          className="add-element"
                          onClick={addEscalationFactor}
                        >
                          <Plus size={15} /> Add Escalation Factor
                        </button>
                      </div>
                    )}

                    {/* Risk Assessment Section */}
                    <div className="risk-assessment-section">
                      <div className="panel-divider" />

                      <div className="panel-heading">
                        <strong>Risk Assessment</strong>
                        <span>5 × 5 Risk Matrix</span>
                      </div>

                      {(['initialRisk', 'residualRisk'] as const).map((riskType) => {
                        const risk = selectedNode.data[riskType] ?? {
                          likelihood: 1,
                          consequence: 1,
                        }

                        const score = risk.likelihood * risk.consequence
                        const level = calculateRiskLevel(score)

                        return (
                          <div className="risk-card" key={riskType}>
                            <strong>
                              {riskType === 'initialRisk'
                                ? 'Initial Risk'
                                : 'Residual Risk'}
                            </strong>

                            <label>LIKELIHOOD (1–5)</label>

                            <select
                              value={risk.likelihood}
                              onChange={(event) =>
                                updateRiskAssessment(
                                  selectedNode.id,
                                  riskType,
                                  'likelihood',
                                  Number(event.target.value),
                                )
                              }
                            >
                              {[1, 2, 3, 4, 5].map((value) => (
                                <option key={value} value={value}>
                                  {value}
                                </option>
                              ))}
                            </select>

                            <label>CONSEQUENCE (1–5)</label>

                            <select
                              value={risk.consequence}
                              onChange={(event) =>
                                updateRiskAssessment(
                                  selectedNode.id,
                                  riskType,
                                  'consequence',
                                  Number(event.target.value),
                                )
                              }
                            >
                              {[1, 2, 3, 4, 5].map((value) => (
                                <option key={value} value={value}>
                                  {value}
                                </option>
                              ))}
                            </select>

                            <div className="risk-result">
                              <span>Risk Score</span>
                              <strong>{score} / 25</strong>

                              <span>Risk Level</span>
                              <strong className={`risk-level ${level.toLowerCase()}`}>
                                {level}
                              </strong>
                            </div>
                          </div>
                        )
                      })}

                      {/* Risk Matrix */}
                      <div className="risk-matrix-container">
                        <strong>Risk Matrix</strong>

                        <div className="risk-mode-selector">
                          <button
                            className={activeRiskType === 'initialRisk' ? 'active' : ''}
                            onClick={() => setActiveRiskType('initialRisk')}
                          >
                            Initial Risk
                          </button>

                          <button
                            className={activeRiskType === 'residualRisk' ? 'active' : ''}
                            onClick={() => setActiveRiskType('residualRisk')}
                          >
                            Residual Risk
                          </button>
                        </div>

                        <div className="risk-matrix">
                          {[5, 4, 3, 2, 1].map((consequence) => (
                            <div className="risk-matrix-row" key={consequence}>
                              <span className="matrix-axis">
                                {consequence}
                              </span>

                              {[1, 2, 3, 4, 5].map((likelihood) => {
                                const score = consequence * likelihood

                                const initialRisk =
                                  selectedNode.data.initialRisk ?? {
                                    likelihood: 1,
                                    consequence: 1,
                                  }

                                const residualRisk =
                                  selectedNode.data.residualRisk ?? {
                                    likelihood: 1,
                                    consequence: 1,
                                  }

                                const initialSelected =
                                  initialRisk.likelihood === likelihood &&
                                  initialRisk.consequence === consequence

                                const residualSelected =
                                  residualRisk.likelihood === likelihood &&
                                  residualRisk.consequence === consequence

                                const isSelected =
                                  activeRiskType === 'initialRisk'
                                    ? initialSelected
                                    : residualSelected

                                return (
                                  <div
                                    key={likelihood}
                                    className={`risk-matrix-cell ${
                                      initialSelected ? 'initial-selected' : ''
                                    } ${residualSelected ? 'residual-selected' : ''}`}
                                    style={{
                                      backgroundColor: getRiskColor(score),
                                    }}
                                    title={`Likelihood: ${likelihood}, Consequence: ${consequence}, Score: ${score}`}
                                    onClick={() => {
                                      updateRiskAssessment(
                                        selectedNode.id,
                                        activeRiskType,
                                        'likelihood',
                                        likelihood,
                                      )

                                      updateRiskAssessment(
                                        selectedNode.id,
                                        activeRiskType,
                                        'consequence',
                                        consequence,
                                      )
                                    }}
                                  >
                                    {score}

                                    {isSelected && (
                                      <span>
                                        {activeRiskType === 'initialRisk' ? 'I' : 'R'}
                                      </span>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ))}

                          <div className="risk-matrix-bottom">
                            <span>L</span>
                            <span>1</span>
                            <span>2</span>
                            <span>3</span>
                            <span>4</span>
                            <span>5</span>
                          </div>
                        </div>

                        <div className="risk-matrix-legend">
                          <span><i className="low-color" /> Low</span>
                          <span><i className="medium-color" /> Medium</span>
                          <span><i className="high-color" /> High</span>
                          <span><i className="extreme-color" /> Extreme</span>
                        </div>
                      </div>
                    </div>

                    <button className="delete-button" onClick={deleteSelected}>
                      <Trash2 size={15} /> Delete element
                    </button>
                  </div>
                ) : (
                  <p className="empty-state">
                    Select an element on the canvas to edit its name and description.
                  </p>
                )}
              </aside>

            </div>

            <footer className="footer-note">
              BowTie Studio · Prototype 0.2 · Validate all risk assessments with a competent HSE professional.
            </footer>
          </>
        )}
      </section>
    </main>
  )
}
