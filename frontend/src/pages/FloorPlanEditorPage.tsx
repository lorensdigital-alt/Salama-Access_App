import { useParams } from "react-router-dom";
import { FloorPlanEditor } from "../components/domain/FloorPlanEditor";

export function FloorPlanEditorPage() {
  const { buildingId, planId } = useParams<{ buildingId: string; planId: string }>();
  return <FloorPlanEditor buildingId={Number(buildingId)} planId={planId ?? "new"} />;
}
