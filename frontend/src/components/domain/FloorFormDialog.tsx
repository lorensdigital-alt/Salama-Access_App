import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../../services/api";
import { buildingService } from "../../services/salama-access";
import type { FloorRequest, FloorResponse } from "../../types/domain";
import { Button } from "../ui/Button";
import { FormField, Input, Textarea } from "../ui/Form";
import { Modal } from "../ui/Modal";

interface FloorFormDialogProps {
  open: boolean;
  buildingId: number;
  onClose: () => void;
  onSaved: (floor: FloorResponse) => void;
}

export function FloorFormDialog({ open, buildingId, onClose, onSaved }: FloorFormDialogProps) {
  const { notify } = useToast();
  const [floorNumber, setFloorNumber] = useState("1");
  const [label, setLabel] = useState("Level 1");
  const [accessibleExitCount, setAccessibleExitCount] = useState("1");
  const [notes, setNotes] = useState("");
  const [floorPlanReference, setFloorPlanReference] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setFloorNumber("1");
    setLabel("Level 1");
    setAccessibleExitCount("1");
    setNotes("");
    setFloorPlanReference("");
    setErrors({});
    setFormError(null);
  }, [open]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    const floorValue = Number(floorNumber);
    const exitsValue = Number(accessibleExitCount);
    if (!floorNumber.trim() || !Number.isInteger(floorValue)) {
      nextErrors.floorNumber = "Use a whole number, such as 1, 2, or -1.";
    }
    if (!label.trim()) {
      nextErrors.label = "Give the floor a clear label.";
    }
    if (!accessibleExitCount.trim() || !Number.isInteger(exitsValue) || exitsValue < 0) {
      nextErrors.accessibleExitCount = "Use a whole number of zero or more.";
    }
    if (notes.trim().length > 2000) {
      nextErrors.notes = "Keep notes under 2000 characters.";
    }
    if (floorPlanReference.trim().length > 500) {
      nextErrors.floorPlanReference = "Keep the reference under 500 characters.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const payload: FloorRequest = {
      floorNumber: floorValue,
      label: label.trim(),
      accessibleExitCount: exitsValue,
      notes: notes.trim() || null,
      floorPlanReference: floorPlanReference.trim() || null,
    };

    setSaving(true);
    try {
      const floor = await buildingService.addFloor(buildingId, payload);
      notify("success", "Floor added", `${floor.label} is ready for evacuation points.`);
      onSaved(floor);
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
      title="Add a floor"
      description="Floors organize evacuation points and give responders precise location context."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="floor-form" loading={saving}>
            Add floor
          </Button>
        </>
      }
    >
      {formError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form id="floor-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Floor number" htmlFor="floor-number" error={errors.floorNumber} hint="Use a number such as 1, 2, or -1 for basement." required>
            <Input
              id="floor-number"
              inputMode="numeric"
              value={floorNumber}
              onChange={(event) => {
                setFloorNumber(event.target.value);
                setLabel(event.target.value ? `Level ${event.target.value}` : "");
              }}
              invalid={Boolean(errors.floorNumber)}
            />
          </FormField>
          <FormField label="Floor label" htmlFor="floor-label" error={errors.label} required>
            <Input
              id="floor-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              invalid={Boolean(errors.label)}
              placeholder="Level 1"
            />
          </FormField>
        </div>

        <FormField
          label="Accessible exit count"
          htmlFor="floor-exits"
          error={errors.accessibleExitCount}
          hint="Number of step-free exits available from this floor."
          required
        >
          <Input
            id="floor-exits"
            inputMode="numeric"
            value={accessibleExitCount}
            onChange={(event) => setAccessibleExitCount(event.target.value)}
            invalid={Boolean(errors.accessibleExitCount)}
          />
        </FormField>

        <FormField label="Floor notes" htmlFor="floor-notes" error={errors.notes} hint="Optional. Include known obstructions or accessible routes.">
          <Textarea
            id="floor-notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="The east stairwell has a working evacuation chair. The west elevator is not fire-rated."
          />
        </FormField>

        <FormField
          label="Floor plan reference"
          htmlFor="floor-plan-reference"
          error={errors.floorPlanReference}
          hint="Optional URL or document reference. Salama Access also renders an illustrative sample plan."
        >
          <Input
            id="floor-plan-reference"
            value={floorPlanReference}
            onChange={(event) => setFloorPlanReference(event.target.value)}
            placeholder="https://example.org/plans/level-1.pdf"
          />
        </FormField>
      </form>
    </Modal>
  );
}
