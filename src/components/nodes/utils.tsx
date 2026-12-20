import React from 'react'
import { Node, Edge, ReactFlowInstance, XYPosition } from '@xyflow/react'

import { writeClipboard, readClipboard } from '@/lib/clipboard'
import { roleInfo } from '@/lib/constants'

const findNode = (nodes: Node[], id: string): Node => {
  return nodes.find((node: Node) => node.id === id) as Node
}

const findEdge = (edges: Edge[], id: string): Edge => {
  return edges.find((edge: Edge) => edge.id === id) as Edge
}

const selectedNodesAndEdges = (nodes: Node[], edges: Edge[]) => {
  const selectedNodes = nodes.filter((node) => node.selected)
  const selectedEdges = edges.filter((edge) => {
    const source = findNode(selectedNodes, edge.source)
    const target = findNode(selectedNodes, edge.target)
    return source && target
  })
  return { selectedNodes, selectedEdges }
}

const cutNodes = async (
  nodes: Node[],
  edges: Edge[],
  reactFlowInstance: ReactFlowInstance | null
) => {
  const { selectedNodes, selectedEdges } = selectedNodesAndEdges(nodes, edges)
  const value = JSON.stringify(
    { nodes: selectedNodes, edges: selectedEdges },
    null,
    '  '
  )
  writeClipboard(value)
  await reactFlowInstance?.deleteElements({ nodes: selectedNodes })
}

const copyNodes = (nodes: Node[], edges: Edge[]) => {
  const { selectedNodes, selectedEdges } = selectedNodesAndEdges(nodes, edges)
  const value = JSON.stringify(
    { nodes: selectedNodes, edges: selectedEdges },
    null,
    '  '
  )
  writeClipboard(value)
}

const pasteNodes = async (
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>,
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>,
  incrementNodeId: () => number,
  offset: XYPosition = { x: 0, y: 0 }
) => { const value = await readClipboard()
  let newNodes: Node[]
  let newEdges: Edge[]
  try {
    const result = JSON.parse(value)
    newNodes = result.nodes
    newEdges = result.edges
  } catch (e) {
    console.log('JSON.parse error', e)
    return
  }
  if (!Array.isArray(newNodes)) return

  const nodeMap: { [key: string]: string } = {}
  newNodes = newNodes.map<Node>((node: Node) => {
    if (node.position) {
      node.position.x = node.position.x + offset.x
      node.position.y = node.position.y + offset.y
    } else {
      node.position = { x: 0, y: 0 }
    }
    const oldId = node.id
    node.id = `node_${incrementNodeId()}`
    nodeMap[oldId] = node.id
    return node
  })
  setNodes((nodes) => {
    for (const node of nodes) {
      node.selected = false
    }
    return nodes.concat(newNodes)
  })

  newEdges = newEdges.map((edge) => {
    edge.source = nodeMap[edge.source]
    edge.target = nodeMap[edge.target]
    edge.id = `reactflow__edge-${edge.source}${edge.sourceHandle}-${edge.target}${edge.targetHandle}`
    return edge
  })
  setEdges((edges: Edge[]) => {
    for (const edge of edges) {
      edge.selected = false
    }
    return edges.concat(newEdges)
  })
}

const deleteNodes = async (
  nodes: Node[],
  reactFlowInstance: ReactFlowInstance | null
) => {
  const selectedNodes = nodes.filter((node) => node.selected)
  await reactFlowInstance?.deleteElements({ nodes: selectedNodes })
}

const selectNodes = (
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>,
  selected: boolean
) => {
  setNodes((nodes) => {
    for (const node of nodes) {
      node.selected = selected
    }
    return [...nodes]
  })
}

const selectEdges = (
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>,
  selected: boolean
) => {
  setEdges((edges) => {
    for (const edge of edges) {
      edge.selected = selected
    }
    return [...edges]
  })
}

const addNode = (
  id: number,
  position: XYPosition,
  role: string,
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>
) => {
  const newNode: Node = {
    id: `node_${id}`,
    type: 'genericNode',
    position,
    data: { ...roleInfo[role].defaults, role },
    selected: true,
  }
  setNodes((nds: Node[]) => nds.concat(newNode))
}

const edgeType = (source: string, target: string, nodes: Node[]) => {
  const sourceNode = findNode(nodes, source)
  const targetNode = findNode(nodes, target)
  //console.log('at: edgeType', {source, target, nodes, sourceNode, targetNode})
  if (sourceNode === undefined || targetNode === undefined) return 'domestic' // default

  const sourceCountry = sourceNode.data.country ?? ''
  const targetCountry = targetNode.data.country ?? ''
  if (sourceCountry === '' || targetCountry === '') return 'domestic' // default

  return sourceCountry === targetCountry ? 'domestic' : 'crossborder'
}

// Return a new nodes array in which the node `id` has `data` merged into a
// copy of its data. Other nodes keep their identity. Never mutate nodes in
// place: @xyflow/react detects changes by object identity.
const updateNodeData = (
  nodes: Node[],
  id: string,
  data: Record<string, unknown>
): Node[] =>
  nodes.map((node) =>
    node.id === id ? { ...node, data: { ...node.data, ...data } } : node
  )

// Return a new edges array with every edge's type recomputed from `nodes`.
// Edges whose type is unchanged keep their identity.
const retypeEdges = (edges: Edge[], nodes: Node[]): Edge[] =>
  edges.map((edge) => {
    const type = edgeType(edge.source, edge.target, nodes)
    return edge.type === type ? edge : { ...edge, type }
  })

export {
  findNode,
  findEdge,
  copyNodes,
  cutNodes,
  pasteNodes,
  deleteNodes,
  selectNodes,
  selectEdges,
  addNode,
  edgeType,
  updateNodeData,
  retypeEdges,
}
