import { Siren } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../../services/api";
import { buildingService, emergencyService } from "../../services/salama-access";
import type {
  BuildingDetailResponse,
  BuildingResponse,
  EmergencyIncidentResponse,
  IncidentType,
  SeverityLevel,
} from "../../types/domain";
import { Button } from "../ui/Button";
import { FormField, Input, Select, Textarea } from "../ui/Form";
import { Modal } from "../ui/Modal";

interface ActivateEmergencyDialogProps {
  open: boolean;
  buildings: BuildingResponse[];
  defaultBuildingId?: number | null;
  onClose: () => void;
  onCreated: (incident: EmergencyIncidentResponse) => void;
}

const incidentTypes: IncidentType[] = ["FIRE", "MEDICAL", "SECURITY", "OTHER"];
const severities: SeverityLevel[] = ["LOW", "MODERATE", "HIGH", "CRITICAL"];

const incidentTypeLabels: Record<IncidentType, string> = {
  FIRE: "Fire or smoke",
  MEDICAL: "Medical emergency",
  SECURITY: "Security threat",
  OTHER: "Other emergency",
};

export function ActivateEmergencyDialog({
  open,
  buildings,
  defaultBuildingId,
  onClose,
  onCreated,
}: ActivateEmergencyDialogProps) {
  const { notify } = useToast();
  const [buildingId, setBuildingId] = useState<number | null>(null);
  const [detail, setDetail] = useState<BuildingDetailResponse | null>(null);
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [floorId, setFloorId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [incidentType, setIncidentType] = useState<IncidentType>("FIRE");
  const [severity, setSeverity] = useState<SeverityLevel>("HIGH");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setBuildingId(defaultBuildingId ?? buildings[0]?.id ?? null);
    setFloorId(null);
    setTitle("");
    setDescription("");
    setIncidentType("FIRE");
    setSeverity("HIGH");
    setErrors({});
    setFormError(null);
  }, [defaultBuildingId, open]);

  useEffect(() => {
    if (!open || !buildingId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingFloors(true);
    buildingService
      .detail(buildingId)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDetail(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingFloors(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [buildingId, open]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!buildingId) nextErrors.buildingId = "Select a building.";
    if (!title.trim()) nextErrors.title = "Give the incident a clear title.";
    if (title.trim().length > 200) nextErrors.title = "Keep the title under 200 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !buildingId) {
      return;
    }

    setSaving(true);
    try {
      const incident = await emergencyService.activate({
        buildingId,
        floorId,
        title: title.trim(),
        description: description.trim() || null,
        incidentType,
        severity,
      });
      notify("success", "Emergency activated", `${incident.title} is now live for responders and occupants.`);
      onCreated(incident);
      onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Activate an emergency"
      description="Activation creates a live incident and opens the response workflow. Use only for a real drill or emergency."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="activate-emergency-form"
            variant="danger"
            loading={saving}
            disabled={buildings.length === 0}
            icon={<Siren className="h-4 w-4" aria-hidden="true" />}
          >
            Activate emergency
          </Button>
        </>
      }
    >
      {buildings.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          Create a building before activating an emergency.
        </div>
      ) : null}

      {formError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form id="activate-emergency-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Building" htmlFor="activate-building" error={errors.buildingId} required>
            <Select
              id="activate-building"
              value={buildingId ?? ""}
              onChange={(event) => {
                setBuildingId(event.target.value ? Number(event.target.value) : null);
                setFloorId(null);
              }}
              invalid={Boolean(errors.buildingId)}
            >
              <option value="">Select a building</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name} · {building.city}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Floor" htmlFor="activate-floor" hint={loadingFloors ? "Loading floors…" : "Optional. Leave blank for the whole building."}>
            <Select id="activate-floor" value={floorId ?? ""} onChange={(event) => setFloorId(event.target.value ? Number(event.target.value) : null)}>
              <option value="">Whole building</option>
              {(detail?.floors ?? []).map((floor) => (
                <option key={floor.id} value={floor.id}>
                  {floor.label} (level {floor.floorNumber})
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Incident title" htmlFor="activate-title" error={errors.title} required>
          <Input
            id="activate-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            invalid={Boolean(errors.title)}
            placeholder="Smoke reported on level 2"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Incident type" htmlFor="activate-type" required>
            <Select id="activate-type" value={incidentType} onChange={(event) => setIncidentType(event.target.value as IncidentType)}>
              {incidentTypes.map((type) => (
                <option key={type} value={type}>
                  {incidentTypeLabels[type]}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Severity" htmlFor="activate-severity" required>
            <Select id="activate-severity" value={severity} onChange={(event) => setSeverity(event.target.value as SeverityLevel)}>
              {severities.map((level) => (
                <option key={level} value={level}>
                  {level.charAt(0) + level.slice(1).toLowerCase()}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Description" htmlFor="activate-description" hint="Optional details responders should know immediately.">
          <Textarea
            id="activate-description"
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Smoke visible near the east stairwell. Avoid the elevator."
          />
        </FormField>
      </form>
    </Modal>
  );
}
