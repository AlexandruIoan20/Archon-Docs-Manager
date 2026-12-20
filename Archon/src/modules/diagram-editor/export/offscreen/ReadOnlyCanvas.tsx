import { useMemo, useRef, useState } from 'react'
import { ConnectionMode, ReactFlow, ReactFlowProvider, ViewportPortal } from '@xyflow/react'
import { DiagramStyleContext, type DiagramStyle } from '../../components/diagram-style'
import { EdgeMarkers } from '../../components/edges/EdgeMarkers'
import { useNodeTypes } from '../../hooks/useNodeTypes'
import { createDiagramStore } from '../../store/diagram.store'
import {
  DiagramStoreProvider,
  useDiagramStore,
  useDiagramStoreApi
} from '../../store/DiagramStoreProvider'
import {
  fileToGraph,
  withSelectedNodes,
  type FlowEdge,
  type FlowNode
} from '../../utils/graph-mapping'
import type { RenderJob } from '../render-queue'
import { useCaptureWhenReady } from './useCaptureWhenReady'
import '../../styles/react-flow.css'
import '../../styles/nodes.css'
import '../../styles/node-chrome.css'
import '../../styles/c4.css'
import '../../styles/edges.css'
import '../../styles/sequence.css'

const ORIGIN = { x: 0, y: 0, zoom: 1 }

/** The diagram as the canvas draws it, with nothing to click, drag or select. */
function StaticFlow({ jobId }: { jobId: number }): React.JSX.Element {
  const container = useRef<HTMLDivElement>(null)
  const store = useDiagramStoreApi()
  const nodes = useDiagramStore((s) => s.nodes)
  const edges = useDiagramStore((s) => s.edges)
  // Measurements land in the store, so the frame and the hotspots use them.
  const onNodesChange = useDiagramStore((s) => s.onNodesChange)
  const { nodeTypes, edgeTypes, nodeStyle, edgeStyle } = useNodeTypes()
  const style = useMemo<DiagramStyle>(
    () => ({ nodeStyle, edgeStyle, connecting: false }),
    [nodeStyle, edgeStyle]
  )
  useCaptureWhenReady(jobId, container, store)

  return (
    <DiagramStyleContext value={style}>
      <div ref={container} className="size-full bg-canvas">
        <ReactFlow<FlowNode, FlowEdge>
          className="ar-flow"
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          defaultViewport={ORIGIN}
          connectionMode={ConnectionMode.Loose}
          nodesDraggable={false}
          nodesConnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          elementsSelectable={false}
          panOnDrag={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          deleteKeyCode={null}
        >
          {/* Inside the viewport, so the captured image keeps its arrowheads. */}
          <ViewportPortal>
            <EdgeMarkers />
          </ViewportPortal>
        </ReactFlow>
      </div>
    </DiagramStyleContext>
  )
}

/**
 * A diagram file drawn on its own store (never registered: no tab knows of
 * it), with nothing selected, for the export to capture.
 */
export function ReadOnlyCanvas({ job }: { job: RenderJob }): React.JSX.Element {
  const [store] = useState(() => createDiagramStore(withSelectedNodes(fileToGraph(job.file), [])))
  return (
    <DiagramStoreProvider store={store}>
      <ReactFlowProvider>
        <StaticFlow jobId={job.id} />
      </ReactFlowProvider>
    </DiagramStoreProvider>
  )
}
