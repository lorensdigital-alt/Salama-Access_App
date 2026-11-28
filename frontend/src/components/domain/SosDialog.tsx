import { MapPin, Siren } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../../services/api";
import { assistanceService, buildingService } from "../../services/salama-access";
import type {
  AccessibilityRequirement,
  AssistanceRequestCreateRequest,
  AssistanceRequestResponse,
  BuildingDetailResponse,
  EmergencyIncidentResponse,
  PriorityLevel,
} from "../../types/domain";
import { ACCESSIBILITY_REQUIREMENTS, PRIORITY_META } from "../../utils/domain";
import { Button } from "../ui/Button";
import { CheckboxCard, FormField, Select, Textarea } from "../ui/Form";
import { Modal } from "../ui/Modal";

interface SosDialogProps {
  open: boolean;
  incidents: EmergencyIncidentResponse[];
  defaultIncidentId?: number | null;
  defaultRequirements?: AccessibilityRequirement[];
  onClose: () => void;
  onCreated: (request: AssistanceRequestResponse) => void;
}

const priorities: PriorityLevel[] = ["ROUTINE", "URGENT", "IMMEDIATE"];

export function SosDialog({
  open,
  incidents,
  defaultIncidentId,
  defaultRequirements = [],
  onClose,
  onCreated,
}: SosDialogProps) {
  const { notify } = useToast();
  const [incidentId, setIncidentId] = useState<number | null>(null);
  const [detail, setDetail] = useState<BuildingDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [floorId, setFloorId] = useState<number | null>(null);
  const [pointId, setPointId] = useState<number | null>(null);
  const [priority, setPriority] = useState<PriorityLevel>("URGENT");
  const [locationNote, setLocationNote] = useState("");
  const [notes, setNotes] = useState("");
  const [requirements, setRequirements] = useState<AccessibilityRequirement[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setIncidentId(defaultIncidentId ?? incidents[0]?.id ?? null);
    setFloorId(null);
    setPointId(null);
    setPriority("URGENT");
    setLocationNote("");
    setNotes("");
    setRequirements([...defaultRequirements]);
    setErrors({});
    setFormError(null);
  }, [defaultIncidentId, open]);

  const selectedIncident = incidents.find((incident) => incident.id === incidentId) ?? null;
  const buildingId = selectedIncident?.buildingId ?? null;

  useEffect(() => {
    if (!open || !buildingId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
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
          setLoadingDetail(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [buildingId, open]);

  const availablePoints = (detail?.evacuationPoints ?? []).filter(
    (point) => floorId === null || point.floorId === null || point.floorId === floorId,
  );

  function toggleRequirement(requirement: AccessibilityRequirement, checked: boolean) {
    setRequirements((current) =>
      checked ? [...new Set([...current, requirement])] : current.filter((value) => value !== requirement),
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!incidentId) nextErrors.incidentId = "Select an active incident.";
    if (locationNote.trim().length > 500) nextErrors.locationNote = "Keep this under 500 characters.";
    if (notes.trim().length > 2000) nextErrors.notes = "Keep this under 2000 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !incidentId) {
      return;
    }

    const payload: AssistanceRequestCreateRequest = {
      floorId,
      evacuationPointId: pointId,
      priority,
      locationNote: locationNote.trim() || null,
      notes: notes.trim() || null,
      requirements,
    };

    setSubmitting(true);
    try {
      const created = await assistanceService.create(incidentId, payload);
      notify(
        "success",
        "Assistance request sent",
        "Responders can now see your location, priority, and accessibility requirements.",
      );
      onCreated(created);
      onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Request emergency assistance"
      description="This creates a real assistance request in the responder queue for an active incident."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="sos-form"
            variant="danger"
            loading={submitting}
            disabled={incidents.length === 0}
            icon={<Siren className="h-4 w-4" aria-hidden="true" />}
          >
            Send SOS request
          </Button>
        </>
      }
    >
      {incidents.length === 0 ? (
        <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-700" role="alert">
          There is no active incident right now, so SOS requests cannot be created. In an immediate life-threatening
          emergency, call your local emergency number.
        </div>
      ) : null}

      {formError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form id="sos-form" className="space-y-5" onSubmit={onSubmit} noValidate>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-red-900">
            <Siren className="h-4 w-4" aria-hidden="true" />
            Only request assistance for a real need
          </p>
          <p className="mt-1 text-sm leading-6 text-red-800">
            Salama Access coordinates building assistance. It does not replace emergency services. Call your local emergency
            number for an immediate life-threatening situation.
          </p>
        </div>

        <FormField label="Active incident" htmlFor="sos-incident" error={errors.incidentId} required>
          <Select
            id="sos-incident"
            value={incidentId ?? ""}
            onChange={(event) => {
              const next = event.target.value ? Number(event.target.value) : null;
              setIncidentId(next);
              setFloorId(null);
              setPointId(null);
            }}
            invalid={Boolean(errors.incidentId)}
          >
            <option value="">Select an incident</option>
            {incidents.map((incident) => (
              <option key={incident.id} value={incident.id}>
                #{incident.id} · {incident.title}
              </option>
            ))}
          </Select>
        </FormField>

        {selectedIncident ? (
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">
            <p className="flex items-center gap-2 font-semibold text-slate-900">
              <MapPin className="h-4 w-4 text-[#123f8f]" aria-hidden="true" />
              {detail?.building.name ?? `Building #${selectedIncident.buildingId}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {selectedIncident.incidentType.replaceAll("_", " ").toLowerCase()} · {selectedIncident.severity.toLowerCase()} severity
              {loadingDetail ? " · loading floors…" : ""}
            </p>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Your floor" htmlFor="sos-floor" hint="Helps responders find you faster.">
            <Select
              id="sos-floor"
              value={floorId ?? ""}
              onChange={(event) => {
                setFloorId(event.target.value ? Number(event.target.value) : null);
                setPointId(null);
              }}
            >
              <option value="">Not sure / whole building</option>
              {(detail?.floors ?? []).map((floor) => (
                <option key={floor.id} value={floor.id}>
                  {floor.label} (level {floor.floorNumber})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Nearest evacuation point" htmlFor="sos-point" hint="Optional. Choose a marked point if you can see one.">
            <Select id="sos-point" value={pointId ?? ""} onChange={(event) => setPointId(event.target.value ? Number(event.target.value) : null)}>
              <option value="">None selected</option>
              {availablePoints.map((point) => (
                <option key={point.id} value={point.id}>
                  {point.name} · {point.pointType.replaceAll("_", " ").toLowerCase()}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <FormField label="Priority" htmlFor="sos-priority" hint={PRIORITY_META[priority].description} required>
          <Select id="sos-priority" value={priority} onChange={(event) => setPriority(event.target.value as PriorityLevel)}>
            {priorities.map((level) => (
              <option key={level} value={level}>
                {PRIORITY_META[level].label}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Where are you exactly?" htmlFor="sos-location" error={errors.locationNote} hint="Example: outside room 204, beside the east stairwell.">
          <Textarea
            id="sos-location"
            rows={2}
            value={locationNote}
            onChange={(event) => setLocationNote(event.target.value)}
            invalid={Boolean(errors.locationNote)}
            placeholder="Outside room 204 on level 2"
          />
        </FormField>

        <FormField label="Anything else responders should know?" htmlFor="sos-notes" error={errors.notes} hint="Optional. Do not include unrelated medical history.">
          <Textarea
            id="sos-notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            invalid={Boolean(errors.notes)}
            placeholder="I can move independently but cannot use stairs."
          />
        </FormField>

        <fieldset>
          <legend className="text-sm font-bold text-slate-900">Assistance requirements</legend>
          <p className="mt-1 text-sm text-slate-600">
            Prefilled from your accessibility profile. Adjust anything that does not apply to this request.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {ACCESSIBILITY_REQUIREMENTS.map((requirement) => (
              <CheckboxCard
                key={requirement.value}
                checked={requirements.includes(requirement.value)}
                onChange={(checked) => toggleRequirement(requirement.value, checked)}
                label={requirement.label}
                description={requirement.description}
              />
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
