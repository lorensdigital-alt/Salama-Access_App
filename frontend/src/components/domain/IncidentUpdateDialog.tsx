import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../../services/api";
import { emergencyService } from "../../services/salama-access";
import type { EmergencyIncidentResponse, IncidentUpdateResponse, UpdateType } from "../../types/domain";
import { UPDATE_TYPE_LABELS } from "../../utils/domain";
import { Button } from "../ui/Button";
import { FormField, Select, Textarea } from "../ui/Form";
import { Modal } from "../ui/Modal";

interface IncidentUpdateDialogProps {
  open: boolean;
  incidents: EmergencyIncidentResponse[];
  defaultIncidentId?: number | null;
  onClose: () => void;
  onCreated: (update: IncidentUpdateResponse) => void;
}

const updateTypes: UpdateType[] = ["OPERATIONAL", "ASSISTANCE", "STATUS_CHANGE", "NOTE", "ALL_CLEAR"];

export function IncidentUpdateDialog({
  open,
  incidents,
  defaultIncidentId,
  onClose,
  onCreated,
}: IncidentUpdateDialogProps) {
  const { notify } = useToast();
  const [incidentId, setIncidentId] = useState<number | null>(null);
  const [updateType, setUpdateType] = useState<UpdateType>("OPERATIONAL");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setIncidentId(defaultIncidentId ?? incidents[0]?.id ?? null);
    setUpdateType("OPERATIONAL");
    setMessage("");
    setErrors({});
    setFormError(null);
  }, [defaultIncidentId, open]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!incidentId) nextErrors.incidentId = "Select an incident.";
    if (!message.trim()) nextErrors.message = "Write the update responders and occupants will see.";
    if (message.trim().length > 2000) nextErrors.message = "Keep the update under 2000 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !incidentId) {
      return;
    }

    setSaving(true);
    try {
      const update = await emergencyService.addUpdate(incidentId, { updateType, message: message.trim() });
      notify("success", "Incident update posted", "The update is now part of the live incident timeline.");
      onCreated(update);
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
      title="Post an incident update"
      description="Updates are timestamped and visible on the incident timeline."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="incident-update-form" loading={saving}>
            Post update
          </Button>
        </>
      }
    >
      {formError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form id="incident-update-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <FormField label="Incident" htmlFor="update-incident" error={errors.incidentId} required>
          <Select
            id="update-incident"
            value={incidentId ?? ""}
            onChange={(event) => setIncidentId(event.target.value ? Number(event.target.value) : null)}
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

        <FormField label="Update type" htmlFor="update-type" required>
          <Select id="update-type" value={updateType} onChange={(event) => setUpdateType(event.target.value as UpdateType)}>
            {updateTypes.map((type) => (
              <option key={type} value={type}>
                {UPDATE_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Message" htmlFor="update-message" error={errors.message} required>
          <Textarea
            id="update-message"
            rows={5}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            invalid={Boolean(errors.message)}
            placeholder="Responders are on level 2. Use the west stairwell and avoid the east corridor."
          />
        </FormField>
      </form>
    </Modal>
  );
}
