import {
  ArrowLeft,
  CheckCircle2,
  Link2,
  MousePointer2,
  Save,
  ShieldAlert,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage } from "../../services/api";
import { floorPlanService, type FloorPlanFile } from "../../services/floorPlans";
import { navigationService } from "../../services/navigation";
import type {
  ApprovalStatus,
  ConnectionType,
  FloorPlanResponse,
  HazardStatus,
  NavigationEdgeRequest,
  NavigationEdgeResponse,
  NavigationGraphResponse,
  NavigationNodeRequest,
  NavigationNodeResponse,
  NavigationNodeType,
  VerificationStatus,
} from "../../types/domain";
import {
  APPROVAL_STATUS_TONE,
  CONNECTION_TYPES,
  CONNECTION_TYPE_LABELS,
  FLOOR_PLAN_STATUS_META,
  HAZARD_STATUS_TONE,
  NAVIGATION_NODE_META,
  NAVIGATION_NODE_TYPES,
  VERIFICATION_STATUS_TONE,
} from "../../utils/domain";
import { formatEnumLabel, formatDateTime } from "../../utils/format";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { CheckboxCard, FormField, Input, Select, Textarea } from "../ui/Form";
import { PageHeader } from "../ui/Page";
import { FloorPlanCanvas } from "./FloorPlanCanvas";

interface FloorPlanEditorProps {
  buildingId: number;
  planId: string;
}

const verificationStatuses: VerificationStatus[] = ["UNVERIFIED", "VERIFIED", "REJECTED"];
const approvalStatuses: ApprovalStatus[] = ["PENDING", "APPROVED", "REVOKED"];
const hazardStatuses: HazardStatus[] = ["CLEAR", "UNKNOWN", "KNOWN_HAZARD", "BLOCKED"];

function nodeRequestFrom(node: NavigationNodeResponse): NavigationNodeRequest {
  return {
    evacuationPointId: node.evacuationPointId,
    label: node.label,
    nodeType: node.nodeType,
    relativeX: node.relativeX,
    relativeY: node.relativeY,
    traversable: node.traversable,
    wheelchairAccessible: node.wheelchairAccessible,
    stepFree: node.stepFree,
    requiresAssistance: node.requiresAssistance,
    ordinaryLift: node.ordinaryLift,
    verificationStatus: node.verificationStatus,
    approvalStatus: node.approvalStatus,
    hazardStatus: node.hazardStatus,
    description: node.description,
  };
}

function edgeRequestFrom(edge: NavigationEdgeResponse): NavigationEdgeRequest {
  return {
    fromNodeId: edge.fromNodeId,
    toNodeId: edge.toNodeId,
    distanceMeters: edge.distanceMeters,
    connectionType: edge.connectionType,
    bidirectional: edge.bidirectional,
    wheelchairAccessible: edge.wheelchairAccessible,
    stepFree: edge.stepFree,
    requiresAssistance: edge.requiresAssistance,
    ordinaryLift: edge.ordinaryLift,
    verificationStatus: edge.verificationStatus,
    approvalStatus: edge.approvalStatus,
    hazardStatus: edge.hazardStatus,
    description: edge.description,
  };
}

function defaultsForNodeType(nodeType: NavigationNodeType): Partial<NavigationNodeRequest> {
  const stepFreeTypes: NavigationNodeType[] = ["ACCESSIBLE_EXIT", "REFUGE_AREA", "ASSEMBLY_POINT", "CORRIDOR"];
  return {
    traversable: nodeType !== "RESTRICTED_AREA",
    wheelchairAccessible: stepFreeTypes.includes(nodeType),
    stepFree: stepFreeTypes.includes(nodeType),
    requiresAssistance: nodeType === "REFUGE_AREA",
    ordinaryLift: false,
    verificationStatus: "UNVERIFIED",
    approvalStatus: "PENDING",
    hazardStatus: "CLEAR",
  };
}

export function FloorPlanEditor({ buildingId, planId }: FloorPlanEditorProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { notify } = useToast();
  const [plan, setPlan] = useState<FloorPlanResponse | null>(null);
  const [plans, setPlans] = useState<FloorPlanResponse[]>([]);
  const [graph, setGraph] = useState<NavigationGraphResponse | null>(null);
  const [file, setFile] = useState<FloorPlanFile | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<number | null>(null);
  const [nodeForm, setNodeForm] = useState<NavigationNodeRequest | null>(null);
  const [edgeForm, setEdgeForm] = useState<NavigationEdgeRequest | null>(null);
  const [placementType, setPlacementType] = useState<NavigationNodeType>("ROOM");
  const [connectMode, setConnectMode] = useState(false);
  const [connectFromId, setConnectFromId] = useState<number | null>(null);
  const [uploadFloorId, setUploadFloorId] = useState("");
  const [uploadLabel, setUploadLabel] = useState("");
  const [uploadPage, setUploadPage] = useState("");
  const [uploadWidth, setUploadWidth] = useState("800");
  const [uploadHeight, setUploadHeight] = useState("590");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [verificationNotes, setVerificationNotes] = useState("");
  const [checklistConfirmed, setChecklistConfirmed] = useState(false);
  const [approvalNotes, setApprovalNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const pendingDragRef = useRef<{ id: number; relativeX: number; relativeY: number } | null>(null);

  const isNew = planId === "new";
  const numericPlanId = isNew ? null : Number(planId);
  const editable = Boolean(plan && ["DRAFT", "PENDING_VERIFICATION"].includes(plan.status));
  const canApply = user?.role === "ADMIN";

  useEffect(() => {
    let cancelled = false;
    let fileRef: FloorPlanFile | null = null;

    async function load() {
      setError(null);
      setFile(null);
      setGraph(null);
      setPlan(null);
      setPlans([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setNodeForm(null);
      setEdgeForm(null);
      if (isNew) {
        return;
      }
      if (!numericPlanId || !Number.isFinite(numericPlanId)) {
        setError("That floor-plan identifier is not valid.");
        return;
      }
      try {
        const planData = await floorPlanService.get(numericPlanId);
        if (cancelled) return;
        setPlan(planData);
        setVerificationNotes(planData.verificationNotes ?? "");
        setApprovalNotes(planData.approvalNotes ?? "");
        const [versionData, graphData, fileData] = await Promise.all([
          floorPlanService.forFloor(planData.floorId),
          navigationService.graph(planData.floorId).catch(() => null),
          floorPlanService.file(planData.id).catch(() => null),
        ]);
        if (cancelled) {
          fileData?.revoke();
          return;
        }
        setPlans(versionData);
        setGraph(graphData);
        if (fileData) {
          fileRef = fileData;
          setFile(fileData);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(getApiErrorMessage(loadError));
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      fileRef?.revoke();
    };
  }, [isNew, numericPlanId, reloadToken]);

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uploadFile) {
      setError("Choose a PDF, PNG, or JPG file to upload.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await floorPlanService.upload({
        floorId: plan?.floorId ?? Number(uploadFloorId),
        label: uploadLabel.trim() || "Uploaded floor plan",
        pdfPage: uploadPage.trim() ? Number(uploadPage) : null,
        coordinateWidth: Number(uploadWidth),
        coordinateHeight: Number(uploadHeight),
        file: uploadFile,
      });
      notify("success", "Floor plan uploaded", `Version ${created.version} is now a draft.`);
      navigate(`/app/admin/buildings/${buildingId}/floor-plans/${created.id}/editor`);
    } catch (uploadError) {
      setError(getApiErrorMessage(uploadError));
    } finally {
      setBusy(false);
    }
  }

  async function placeNode(relativeX: number, relativeY: number) {
    if (!plan || !editable || !canApply) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await navigationService.createNode(plan.id, {
        ...defaultsForNodeType(placementType),
        label: `${NAVIGATION_NODE_META[placementType].short} ${(graph?.nodes.length ?? 0) + 1}`,
        nodeType: placementType,
        relativeX: Math.round(relativeX * 10000) / 10000,
        relativeY: Math.round(relativeY * 10000) / 10000,
        description: "SIMULATED / UNVERIFIED marker placed in the draft editor.",
      });
      setGraph((current) =>
        current ? { ...current, nodes: [...current.nodes, created] } : current,
      );
      setSelectedNodeId(created.id);
      setSelectedEdgeId(null);
      setNodeForm(nodeRequestFrom(created));
      setEdgeForm(null);
      notify("success", "Marker placed", `${created.label} is a draft marker. Verify it before approval.`);
    } catch (createError) {
      setError(getApiErrorMessage(createError));
    } finally {
      setBusy(false);
    }
  }

  async function moveNode(nodeId: number, relativeX: number, relativeY: number) {
    pendingDragRef.current = { id: nodeId, relativeX, relativeY };
    setGraph((current) =>
      current
        ? {
            ...current,
            nodes: current.nodes.map((node) =>
              node.id === nodeId ? { ...node, relativeX, relativeY } : node,
            ),
          }
        : current,
    );
  }

  async function finishNodeMove(nodeId: number) {
    const pending = pendingDragRef.current;
    pendingDragRef.current = null;
    if (!plan || !editable || !canApply || !pending || pending.id !== nodeId) {
      return;
    }
    const node = graph?.nodes.find((item) => item.id === nodeId);
    if (!node) {
      return;
    }
    try {
      const updated = await navigationService.updateNode(nodeId, {
        ...nodeRequestFrom(node),
        relativeX: Math.round(pending.relativeX * 10000) / 10000,
        relativeY: Math.round(pending.relativeY * 10000) / 10000,
      });
      setGraph((current) =>
        current
          ? { ...current, nodes: current.nodes.map((item) => (item.id === nodeId ? updated : item)) }
          : current,
      );
      setNodeForm(nodeRequestFrom(updated));
    } catch (moveError) {
      setError(getApiErrorMessage(moveError));
    }
  }

  async function onNodeClick(nodeId: number) {
    if (!connectMode || !plan || !editable || !canApply) {
      const node = graph?.nodes.find((item) => item.id === nodeId);
      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);
      setNodeForm(node ? nodeRequestFrom(node) : null);
      setEdgeForm(null);
      return;
    }
    if (connectFromId === null) {
      setConnectFromId(nodeId);
      setSelectedNodeId(nodeId);
      return;
    }
    if (connectFromId === nodeId) {
      setConnectFromId(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await navigationService.createEdge(plan.id, {
        fromNodeId: connectFromId,
        toNodeId: nodeId,
        distanceMeters: 10,
        connectionType: "CORRIDOR",
        bidirectional: true,
        wheelchairAccessible: true,
        stepFree: true,
        requiresAssistance: false,
        ordinaryLift: false,
        verificationStatus: "UNVERIFIED",
        approvalStatus: "PENDING",
        hazardStatus: "CLEAR",
        description: "SIMULATED / UNVERIFIED connection. Measure the real distance before verification.",
      });
      setGraph((current) => (current ? { ...current, edges: [...current.edges, created] } : current));
      setSelectedEdgeId(created.id);
      setSelectedNodeId(null);
      setEdgeForm(edgeRequestFrom(created));
      setNodeForm(null);
      setConnectFromId(null);
      setConnectMode(false);
      notify("info", "Draft connection created", "Set the measured distance and accessibility before verification.");
    } catch (edgeError) {
      setError(getApiErrorMessage(edgeError));
    } finally {
      setBusy(false);
    }
  }

  function onEdgeClick(edgeId: number) {
    const edge = graph?.edges.find((item) => item.id === edgeId);
    setSelectedEdgeId(edgeId);
    setSelectedNodeId(null);
    setEdgeForm(edge ? edgeRequestFrom(edge) : null);
    setNodeForm(null);
  }

  async function saveNode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nodeForm || selectedNodeId === null || !canApply) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await navigationService.updateNode(selectedNodeId, nodeForm);
      setGraph((current) =>
        current
          ? { ...current, nodes: current.nodes.map((item) => (item.id === updated.id ? updated : item)) }
          : current,
      );
      setNodeForm(nodeRequestFrom(updated));
      notify("success", "Marker saved", `${updated.label} was updated in the draft plan.`);
    } catch (saveError) {
      setError(getApiErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function deleteNode() {
    if (selectedNodeId === null || !canApply) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await navigationService.deleteNode(selectedNodeId);
      setGraph((current) =>
        current
          ? {
              ...current,
              nodes: current.nodes.filter((node) => node.id !== selectedNodeId),
              edges: current.edges.filter(
                (edge) => edge.fromNodeId !== selectedNodeId && edge.toNodeId !== selectedNodeId,
              ),
            }
          : current,
      );
      setSelectedNodeId(null);
      setNodeForm(null);
      notify("success", "Marker removed", "The draft marker and its connections were removed.");
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError));
    } finally {
      setBusy(false);
    }
  }

  async function saveEdge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edgeForm || selectedEdgeId === null || !canApply) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await navigationService.updateEdge(selectedEdgeId, edgeForm);
      setGraph((current) =>
        current
          ? { ...current, edges: current.edges.map((item) => (item.id === updated.id ? updated : item)) }
          : current,
      );
      setEdgeForm(edgeRequestFrom(updated));
      notify("success", "Connection saved", "The draft connection was updated.");
    } catch (saveError) {
      setError(getApiErrorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }

  async function deleteEdge() {
    if (selectedEdgeId === null || !canApply) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await navigationService.deleteEdge(selectedEdgeId);
      setGraph((current) =>
        current ? { ...current, edges: current.edges.filter((edge) => edge.id !== selectedEdgeId) } : current,
      );
      setSelectedEdgeId(null);
      setEdgeForm(null);
      notify("success", "Connection removed", "The draft connection was removed.");
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!plan) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await floorPlanService.verify(plan.id, {
        verificationNotes: verificationNotes.trim() || "SIMULATED demo checklist confirmed.",
        checklistConfirmed,
      });
      setPlan(updated);
      setReloadToken((value) => value + 1);
      notify("success", "Verification recorded", "The plan is ready for approval review.");
    } catch (verifyError) {
      setError(getApiErrorMessage(verifyError));
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!plan) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await floorPlanService.approve(plan.id, {
        approvalNotes: approvalNotes.trim() || "SIMULATED demo approval for the hackathon scenario.",
      });
      setPlan(updated);
      setReloadToken((value) => value + 1);
      notify("success", "Plan approved", "Only approved, verified data is used for operational guidance.");
    } catch (approveError) {
      setError(getApiErrorMessage(approveError));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (plan && !uploadFloorId) {
      setUploadFloorId(String(plan.floorId));
    }
  }, [plan, uploadFloorId]);

  const plannedStatusMeta = plan ? FLOOR_PLAN_STATUS_META[plan.status] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin · floor-plan mapping"
        title={plan ? `Map editor · ${plan.label}` : "Upload a floor plan"}
        description="Normalized marker placement, graph editing, verification, and approval for a single plan version."
        actions={
          <Link
            to={`/app/buildings/${buildingId}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Building detail
          </Link>
        }
      />

      {!canApply ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900" role="alert">
          Only administrators can edit floor plans.
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900" role="alert">
          {error}
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="plan-version-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="plan-version-title" className="text-lg font-bold text-slate-950">
              Plan versions
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Each upload is a new version. Only the latest draft can be edited and approved.
            </p>
          </div>
          {plannedStatusMeta ? <Badge tone={plannedStatusMeta.tone}>{plannedStatusMeta.label}</Badge> : null}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <FormField label="Select plan version" htmlFor="plan-version" className="min-w-56 flex-1">
            <Select
              id="plan-version"
              value={plan ? String(plan.id) : ""}
              onChange={(event) => {
                if (event.target.value) {
                  navigate(`/app/admin/buildings/${buildingId}/floor-plans/${event.target.value}/editor`);
                }
              }}
            >
              <option value="">{isNew ? "New upload" : "Choose a version"}</option>
              {plans.map((version) => (
                <option key={version.id} value={version.id}>
                  v{version.version} · {version.label} · {version.status.toLowerCase()}
                </option>
              ))}
            </Select>
          </FormField>
          <Button
            variant="secondary"
            onClick={() => navigate(`/app/admin/buildings/${buildingId}/floor-plans/new/editor`)}
            icon={<UploadCloud className="h-4 w-4" aria-hidden="true" />}
          >
            Upload new plan
          </Button>
        </div>
        {plan ? (
          <p className="mt-3 text-xs text-slate-500">
            Uploaded {formatDateTime(plan.uploadedAt)} · {plan.coordinateWidth}×{plan.coordinateHeight} normalized units ·{" "}
            {graph?.graphSha256 ? `graph hash ${graph.graphSha256.slice(0, 12)}…` : "no graph hash yet"}
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="upload-title">
        <h2 id="upload-title" className="text-lg font-bold text-slate-950">
          Upload PDF / PNG / JPG
        </h2>
        <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={onUpload}>
          <FormField label="Floor ID" htmlFor="upload-floor-id" required>
            <Input
              id="upload-floor-id"
              type="number"
              min={1}
              required
              value={uploadFloorId}
              onChange={(event) => setUploadFloorId(event.target.value)}
            />
          </FormField>
          <FormField label="Label" htmlFor="upload-label" required>
            <Input
              id="upload-label"
              required
              value={uploadLabel}
              onChange={(event) => setUploadLabel(event.target.value)}
              placeholder="Third Floor · SIMULATED draft"
            />
          </FormField>
          <FormField label="PDF page (optional)" htmlFor="upload-page" hint="Only used for PDF plans">
            <Input
              id="upload-page"
              type="number"
              min={1}
              value={uploadPage}
              onChange={(event) => setUploadPage(event.target.value)}
            />
          </FormField>
          <FormField label="Coordinate width" htmlFor="upload-width" required>
            <Input
              id="upload-width"
              type="number"
              min={1}
              required
              value={uploadWidth}
              onChange={(event) => setUploadWidth(event.target.value)}
            />
          </FormField>
          <FormField label="Coordinate height" htmlFor="upload-height" required>
            <Input
              id="upload-height"
              type="number"
              min={1}
              required
              value={uploadHeight}
              onChange={(event) => setUploadHeight(event.target.value)}
            />
          </FormField>
          <FormField label="Plan file" htmlFor="upload-file" required>
            <Input
              id="upload-file"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              required
              onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
            />
          </FormField>
          <div className="flex items-end sm:col-span-2 lg:col-span-3">
            <Button type="submit" loading={busy} icon={<UploadCloud className="h-4 w-4" aria-hidden="true" />}>
              Upload and open editor
            </Button>
          </div>
        </form>
      </section>

      {plan ? (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="editor-map-title">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="editor-map-title" className="text-lg font-bold text-slate-950">
                  Normalized map editor
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Click the drawing to place the selected marker, drag markers to move them, and select markers or
                  connections to edit their properties.
                </p>
              </div>
              <Badge tone={editable ? "info" : "warning"}>
                {editable ? "Draft — editable" : `${FLOOR_PLAN_STATUS_META[plan.status].label} — read only`}
              </Badge>
            </div>

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <FormField label="Marker to place" htmlFor="marker-type" className="min-w-52">
                <Select
                  id="marker-type"
                  value={placementType}
                  disabled={!editable || !canApply}
                  onChange={(event) => setPlacementType(event.target.value as NavigationNodeType)}
                >
                  {NAVIGATION_NODE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {NAVIGATION_NODE_META[type].label}
                    </option>
                  ))}
                </Select>
              </FormField>
              <Button
                variant={connectMode ? "teal" : "secondary"}
                disabled={!editable || !canApply}
                aria-pressed={connectMode}
                onClick={() => {
                  setConnectMode((current) => !current);
                  setConnectFromId(null);
                }}
                icon={<Link2 className="h-4 w-4" aria-hidden="true" />}
              >
                {connectMode ? "Connecting…" : "Connect two nodes"}
              </Button>
              {connectMode ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-900" role="status">
                  <MousePointer2 className="h-4 w-4" aria-hidden="true" />
                  {connectFromId === null
                    ? "Select the first marker"
                    : `First marker #${connectFromId}; select the second`}
                </span>
              ) : null}
            </div>

            <div className="mt-4">
              <FloorPlanCanvas
                plan={plan}
                graph={graph}
                fileUrl={file?.url ?? null}
                contentType={file?.contentType ?? plan.contentType}
                interactive={editable && canApply}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                connectFromId={connectFromId}
                onCanvasClick={(x, y) => void placeNode(x, y)}
                onNodeClick={(id) => void onNodeClick(id)}
                onEdgeClick={onEdgeClick}
                onNodeDrag={(id, x, y) => void moveNode(id, x, y)}
                onNodeDragEnd={(id) => void finishNodeMove(id)}
              />
            </div>
            {graph ? (
              <p className="mt-3 text-xs text-slate-500">
                {graph.safetyNotice} {graph.nodes.length} markers · {graph.edges.length} connections
              </p>
            ) : null}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="node-properties-title">
              <h2 id="node-properties-title" className="text-lg font-bold text-slate-950">
                Marker properties
              </h2>
              {nodeForm ? (
                <form className="mt-4 space-y-3" onSubmit={saveNode}>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Marker #{selectedNodeId}</p>
                  <FormField label="Label" htmlFor="node-label" required>
                    <Input
                      id="node-label"
                      required
                      value={nodeForm.label}
                      disabled={!editable || !canApply}
                      onChange={(event) => setNodeForm({ ...nodeForm, label: event.target.value })}
                    />
                  </FormField>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Type" htmlFor="node-type">
                      <Select
                        id="node-type"
                        value={nodeForm.nodeType}
                        disabled={!editable || !canApply}
                        onChange={(event) => setNodeForm({ ...nodeForm, nodeType: event.target.value as NavigationNodeType })}
                      >
                        {NAVIGATION_NODE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {NAVIGATION_NODE_META[type].label}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="Evacuation point ID (optional)" htmlFor="node-point">
                      <Input
                        id="node-point"
                        type="number"
                        min={1}
                        value={nodeForm.evacuationPointId ?? ""}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setNodeForm({
                            ...nodeForm,
                            evacuationPointId: event.target.value ? Number(event.target.value) : null,
                          })
                        }
                      />
                    </FormField>
                    <FormField label="Relative X (0–1)" htmlFor="node-x">
                      <Input
                        id="node-x"
                        type="number"
                        step="0.001"
                        min={0}
                        max={1}
                        value={nodeForm.relativeX}
                        disabled={!editable || !canApply}
                        onChange={(event) => setNodeForm({ ...nodeForm, relativeX: Number(event.target.value) })}
                      />
                    </FormField>
                    <FormField label="Relative Y (0–1)" htmlFor="node-y">
                      <Input
                        id="node-y"
                        type="number"
                        step="0.001"
                        min={0}
                        max={1}
                        value={nodeForm.relativeY}
                        disabled={!editable || !canApply}
                        onChange={(event) => setNodeForm({ ...nodeForm, relativeY: Number(event.target.value) })}
                      />
                    </FormField>
                    <FormField label="Verification" htmlFor="node-verification">
                      <Select
                        id="node-verification"
                        value={nodeForm.verificationStatus ?? "UNVERIFIED"}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setNodeForm({ ...nodeForm, verificationStatus: event.target.value as VerificationStatus })
                        }
                      >
                        {verificationStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatEnumLabel(status)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="Approval" htmlFor="node-approval">
                      <Select
                        id="node-approval"
                        value={nodeForm.approvalStatus ?? "PENDING"}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setNodeForm({ ...nodeForm, approvalStatus: event.target.value as ApprovalStatus })
                        }
                      >
                        {approvalStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatEnumLabel(status)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="Hazard" htmlFor="node-hazard">
                      <Select
                        id="node-hazard"
                        value={nodeForm.hazardStatus ?? "CLEAR"}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setNodeForm({ ...nodeForm, hazardStatus: event.target.value as HazardStatus })
                        }
                      >
                        {hazardStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatEnumLabel(status)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ["traversable", "Traversable"],
                        ["wheelchairAccessible", "Wheelchair accessible"],
                        ["stepFree", "Step-free"],
                        ["requiresAssistance", "Requires assistance"],
                        ["ordinaryLift", "Ordinary lift (not for fire)"],
                      ] as const
                    ).map(([field, label]) => (
                      <CheckboxCard
                        key={field}
                        checked={Boolean(nodeForm[field])}
                        disabled={!editable || !canApply}
                        label={label}
                        onChange={(checked) => setNodeForm({ ...nodeForm, [field]: checked })}
                      />
                    ))}
                  </div>
                  <FormField label="Description" htmlFor="node-description">
                    <Textarea
                      id="node-description"
                      rows={2}
                      value={nodeForm.description ?? ""}
                      disabled={!editable || !canApply}
                      onChange={(event) => setNodeForm({ ...nodeForm, description: event.target.value })}
                    />
                  </FormField>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={VERIFICATION_STATUS_TONE[nodeForm.verificationStatus ?? "UNVERIFIED"]}>
                      {formatEnumLabel(nodeForm.verificationStatus ?? "UNVERIFIED")}
                    </Badge>
                    <Badge tone={APPROVAL_STATUS_TONE[nodeForm.approvalStatus ?? "PENDING"]}>
                      {formatEnumLabel(nodeForm.approvalStatus ?? "PENDING")}
                    </Badge>
                    <Badge tone={HAZARD_STATUS_TONE[nodeForm.hazardStatus ?? "CLEAR"]}>
                      {formatEnumLabel(nodeForm.hazardStatus ?? "CLEAR")}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" loading={busy} disabled={!editable || !canApply} icon={<Save className="h-4 w-4" />}>
                      Save marker
                    </Button>
                    <Button
                      variant="ghost"
                      loading={busy}
                      disabled={!editable || !canApply}
                      onClick={() => void deleteNode()}
                      icon={<Trash2 className="h-4 w-4" />}
                    >
                      Delete marker
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  Select a marker on the drawing to edit its label, type, coordinates, accessibility, verification,
                  approval, and hazard status.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="edge-properties-title">
              <h2 id="edge-properties-title" className="text-lg font-bold text-slate-950">
                Connection properties
              </h2>
              {edgeForm ? (
                <form className="mt-4 space-y-3" onSubmit={saveEdge}>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Connection #{selectedEdgeId}</p>
                  <p className="text-sm text-slate-700">
                    Marker #{edgeForm.fromNodeId} → marker #{edgeForm.toNodeId}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Distance (metres)" htmlFor="edge-distance" required>
                      <Input
                        id="edge-distance"
                        type="number"
                        min={0.01}
                        step="0.1"
                        required
                        value={edgeForm.distanceMeters}
                        disabled={!editable || !canApply}
                        onChange={(event) => setEdgeForm({ ...edgeForm, distanceMeters: Number(event.target.value) })}
                      />
                    </FormField>
                    <FormField label="Connection type" htmlFor="edge-type">
                      <Select
                        id="edge-type"
                        value={edgeForm.connectionType}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setEdgeForm({ ...edgeForm, connectionType: event.target.value as ConnectionType })
                        }
                      >
                        {CONNECTION_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {CONNECTION_TYPE_LABELS[type]}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="Verification" htmlFor="edge-verification">
                      <Select
                        id="edge-verification"
                        value={edgeForm.verificationStatus ?? "UNVERIFIED"}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setEdgeForm({ ...edgeForm, verificationStatus: event.target.value as VerificationStatus })
                        }
                      >
                        {verificationStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatEnumLabel(status)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="Approval" htmlFor="edge-approval">
                      <Select
                        id="edge-approval"
                        value={edgeForm.approvalStatus ?? "PENDING"}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setEdgeForm({ ...edgeForm, approvalStatus: event.target.value as ApprovalStatus })
                        }
                      >
                        {approvalStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatEnumLabel(status)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField label="Hazard" htmlFor="edge-hazard">
                      <Select
                        id="edge-hazard"
                        value={edgeForm.hazardStatus ?? "CLEAR"}
                        disabled={!editable || !canApply}
                        onChange={(event) =>
                          setEdgeForm({ ...edgeForm, hazardStatus: event.target.value as HazardStatus })
                        }
                      >
                        {hazardStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatEnumLabel(status)}
                          </option>
                        ))}
                      </Select>
                    </FormField>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ["bidirectional", "Bidirectional"],
                        ["wheelchairAccessible", "Wheelchair accessible"],
                        ["stepFree", "Step-free"],
                        ["requiresAssistance", "Requires assistance"],
                        ["ordinaryLift", "Ordinary lift (not for fire)"],
                      ] as const
                    ).map(([field, label]) => (
                      <CheckboxCard
                        key={field}
                        checked={Boolean(edgeForm[field])}
                        disabled={!editable || !canApply}
                        label={label}
                        onChange={(checked) => setEdgeForm({ ...edgeForm, [field]: checked })}
                      />
                    ))}
                  </div>
                  <FormField label="Description" htmlFor="edge-description">
                    <Textarea
                      id="edge-description"
                      rows={2}
                      value={edgeForm.description ?? ""}
                      disabled={!editable || !canApply}
                      onChange={(event) => setEdgeForm({ ...edgeForm, description: event.target.value })}
                    />
                  </FormField>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" loading={busy} disabled={!editable || !canApply} icon={<Save className="h-4 w-4" />}>
                      Save connection
                    </Button>
                    <Button
                      variant="ghost"
                      loading={busy}
                      disabled={!editable || !canApply}
                      onClick={() => void deleteEdge()}
                      icon={<Trash2 className="h-4 w-4" />}
                    >
                      Delete connection
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  Use “Connect two nodes”, then select two markers. Select any connection line to edit its measured
                  distance, accessibility, verification, approval, and hazard status.
                </p>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-teal-200 bg-teal-50 p-5" aria-labelledby="approval-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="approval-title" className="text-lg font-bold text-teal-950">
                  Verification and approval checklist
                </h2>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-teal-900">
                  Unverified plans are SIMULATED drafts and must never be used operationally. Check the drawing against
                  the approved paper plan, confirm step-free routes, and inspect all hazard flags before approval.
                </p>
              </div>
              <Badge tone={plan.status === "APPROVED" ? "success" : "warning"}>
                {FLOOR_PLAN_STATUS_META[plan.status].label}
              </Badge>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <CheckboxCard
                checked={checklistConfirmed}
                disabled={!editable || !canApply}
                onChange={setChecklistConfirmed}
                label="I checked markers, exits, refuge areas, and distances against the approved source plan"
                description="Draft markers and illustrative coordinates remain SIMULATED until verified."
              />
              <div className="rounded-xl border border-teal-200 bg-white p-3 text-xs leading-5 text-teal-900">
                <p className="font-bold">Automatic gates</p>
                <p className="mt-1">
                  The API rejects approval when verification is missing, markers are unverified, edges are unapproved,
                  or any hazard is unknown/blocked.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <FormField label="Verification notes" htmlFor="verification-notes">
                <Textarea
                  id="verification-notes"
                  rows={3}
                  value={verificationNotes}
                  disabled={!editable || !canApply}
                  onChange={(event) => setVerificationNotes(event.target.value)}
                  placeholder="SIMULATED: checked against the approved paper plan…"
                />
              </FormField>
              <FormField label="Approval notes" htmlFor="approval-notes">
                <Textarea
                  id="approval-notes"
                  rows={3}
                  value={approvalNotes}
                  disabled={!editable || !canApply || plan.status !== "PENDING_VERIFICATION"}
                  onChange={(event) => setApprovalNotes(event.target.value)}
                  placeholder="SIMULATED: approved for the demo scenario…"
                />
              </FormField>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                variant="teal"
                loading={busy}
                disabled={!editable || !canApply}
                onClick={() => void verify()}
                icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              >
                Record verification
              </Button>
              <Button
                loading={busy}
                disabled={!editable || !canApply || plan.status !== "PENDING_VERIFICATION"}
                onClick={() => void approve()}
                icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
              >
                Approve plan version
              </Button>
              {plan.approvedGraphSha256 ? (
                <Badge tone="success">Approved graph hash {plan.approvedGraphSha256.slice(0, 12)}…</Badge>
              ) : null}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
