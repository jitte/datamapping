import { useContext } from 'react'
import { Node } from '@xyflow/react'
import { NodeDataType } from '@/components/nodes/types'
import {
  MenubarMenu,
  MenubarTrigger,
  MenubarContent,
  MenubarItem,
  MenubarSub,
  MenubarSubTrigger,
  MenubarSubContent,
  MenubarCheckboxItem,
  MenubarSeparator,
} from '@/components/ui/menubar'
import { Badge } from '@/components/ui/badge'
import { Check } from 'lucide-react'

import { useLocalStore } from '@/lib/store'
import { DataFlowContext } from '@/lib/contexts'
import { ProjectType } from '@/components/projects/types'
import { CountryFlag } from '../countries'

const NodeMenubarItem = ({ node }: { node: Node<NodeDataType> }) => {
  return (
    <div className="flex flex-row items-center gap-1">
      <CountryFlag countryCode={node.data.country} />
      <Badge variant="outline">{node.data.role}</Badge>
      {node.data.name}
    </div>
  )
}

const NodeMenubarItems = ({
  project,
  showOnlyNamedNode,
  onSelect,
}: {
  project: ProjectType
  showOnlyNamedNode: boolean
  onSelect: (project: ProjectType, node: Node) => void
}) => {
  const nodes = project.nodes.filter(
    (node) => !showOnlyNamedNode || node.data.name
  )
  return (
    <MenubarSubContent>
      {nodes.length > 0 ? (
        nodes.map((node) => (
          <MenubarItem
            key={`pj_${project.id}_${node.id}`}
            onClick={() => onSelect(project, node)}
          >
            <NodeMenubarItem node={node} />
          </MenubarItem>
        ))
      ) : (
        <div className='px-2 text-sm'>Nothing to show</div>
      )}
    </MenubarSubContent>
  )
}

// Select only the node `id`, without mutating the given nodes.
const selectOnly = <T extends Node>(nodes: T[], id: string): T[] =>
  nodes.map((nd) => ({ ...nd, selected: nd.id === id }))

const FindMenu = () => {
  const {
    projects,
    storeProjects,
    currentProjectId,
    storeCurrentProjectId,
    preference,
    storePreference,
  } = useLocalStore()
  const { setNodes } = useContext(DataFlowContext)

  const handleShowOnlyNamedNode = () => {
    storePreference({
      ...preference,
      showOnlyNamedNode: !preference.showOnlyNamedNode,
    })
  }

  const handleSelect = (project: ProjectType, node: Node) => {
    if (project.id !== currentProjectId) {
      storeProjects(
        projects.map((pj) =>
          pj.id === project.id
            ? { ...pj, nodes: selectOnly(pj.nodes, node.id) }
            : pj
        )
      )
      storeCurrentProjectId(project.id)
    } else {
      setNodes((nodes) => selectOnly(nodes, node.id))
    }
  }

  return (
    <MenubarMenu>
      <MenubarTrigger>Find</MenubarTrigger>
      <MenubarContent>
        {projects.map((project) => (
          <MenubarSub key={`pj_${project.id}`}>
            {project.id === currentProjectId ? (
              <MenubarSubTrigger>
                <Check size={16} className="mr-2" />
                {project.name}
              </MenubarSubTrigger>
            ) : (
              <MenubarSubTrigger inset>{project.name}</MenubarSubTrigger>
            )}
            <NodeMenubarItems
              project={project}
              showOnlyNamedNode={preference.showOnlyNamedNode}
              onSelect={handleSelect}
            />
          </MenubarSub>
        ))}
        <MenubarSeparator />
        <MenubarCheckboxItem
          onCheckedChange={handleShowOnlyNamedNode}
          checked={preference.showOnlyNamedNode}
        >
          Show Only Named Node
        </MenubarCheckboxItem>
      </MenubarContent>
    </MenubarMenu>
  )
}

export { FindMenu }
