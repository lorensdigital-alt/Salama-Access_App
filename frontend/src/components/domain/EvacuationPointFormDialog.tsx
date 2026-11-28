import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../../services/api";
import { buildingService } from "../../services/salama-access";
import type {
  EvacuationPointRequest,
  EvacuationPointResponse,
  EvacuationPointType,
  FloorResponse,
} from "../../types/domain";
import { EVACUATION_POINT_META } from "../../utils/domain";
import { Button } from "../ui/Button";
import { CheckboxCard, FormField, Input, Select, Textarea } from "../ui/Form";
import { Modal } from "../ui/Modal";

interface EvacuationPointFormDialogProps {
  open: boolean;
  buildingId: number;
  floors: FloorResponse[];
  defaultFloorId?: number | null;
  point?: EvacuationPointResponse | null;
  onClose: () => void;
  onSaved: (point: EvacuationPointResponse) => void;
}

const pointTypes = Object.keys(EVACUATION_POINT_META) as EvacuationPointType[];

function optionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function EvacuationPointFormDialog({
  open,
  buildingId,
  floors,
  defaultFloorId,
  point,
  onClose,
  onSaved,
}: EvacuationPointFormDialogProps) {
  const { notify } = useToast();
  const [name, setName] = useState("");
  const [pointType, setPointType] = useState<EvacuationPointType>("EMERGENCY_EXIT");
  const [floorId, setFloorId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [wheelchairAccessible, setWheelchairAccessible] = useState(false);
  const [capacity, setCapacity] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName(point?.name ?? "");
    setPointType(point?.pointType ?? "EMERGENCY_EXIT");
    setFloorId(
      point?.floorId ? String(point.floorId) : defaultFloorId ? String(defaultFloorId) : "",
    );
    setDescription(point?.description ?? "");
    setInstructions(point?.instructions ?? "");
    setLatitude(point?.latitude === null || point?.latitude === undefined ? "" : String(point.latitude));
    setLongitude(point?.longitude === null || point?.longitude === undefined ? "" : String(point.longitude));
    setWheelchairAccessible(point?.wheelchairAccessible ?? false);
    setCapacity(point?.capacity === null || point?.capacity === undefined ? "" : String(point.capacity));
    setErrors({});
    setFormError(null);
  }, [defaultFloorId, open, point]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) {
      nextErrors.name = "Give the evacuation point a clear name.";
    }
    const capacityValue = optionalNumber(capacity);
    if (capacity.trim() && (capacityValue === null || !Number.isInteger(capacityValue) || capacityValue < 0)) {
      nextErrors.capacity = "Use a whole number of zero or more.";
    }
    const latitudeValue = optionalNumber(latitude);
    const longitudeValue = optionalNumber(longitude);
    if (latitude.trim() && (latitudeValue === null || latitudeValue < -90 || latitudeValue > 90)) {
      nextErrors.latitude = "Use a latitude between -90 and 90.";
    }
    if (longitude.trim() && (longitudeValue === null || longitudeValue < -180 || longitudeValue > 180)) {
      nextErrors.longitude = "Use a longitude between -180 and 180.";
    }
    if (description.trim().length > 2000) {
      nextErrors.description = "Keep the description under 2000 characters.";
    }
    if (instructions.trim().length > 2000) {
      nextErrors.instructions = "Keep instructions under 2000 characters.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const payload: EvacuationPointRequest = {
      floorId: floorId ? Number(floorId) : null,
      name: name.trim(),
      pointType,
      description: description.trim() || null,
      latitude: latitudeValue,
      longitude: longitudeValue,
      wheelchairAccessible,
      capacity: capacityValue,
      instructions: instructions.trim() || null,
    };

    setSaving(true);
    try {
      const saved = point
        ? await buildingService.updateEvacuationPoint(buildingId, point.id, payload)
        : await buildingService.addEvacuationPoint(buildingId, payload);
      notify("success", point ? "Evacuation point updated" : "Evacuation point added", `${saved.name} is now available on the floor plan.`);
      onSaved(saved);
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
      title={point ? "Edit evacuation point" : "Add an evacuation point"}
      description="Distinct markers help people find exits, refuge areas, and assembly points during an incident."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="evacuation-point-form" loading={saving}>
            {point ? "Save point" : "Add point"}
          </Button>
        </>
      }
    >
      {formError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form id="evacuation-point-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <FormField label="Point name" htmlFor="point-name" error={errors.name} required>
          <Input
            id="point-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            invalid={Boolean(errors.name)}
            placeholder="East stairwell exit"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Point type" htmlFor="point-type" required>
            <Select id="point-type" value={pointType} onChange={(event) => setPointType(event.target.value as EvacuationPointType)}>
              {pointTypes.map((type) => (
                <option key={type} value={type}>
                  {EVACUATION_POINT_META[type].label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Floor" htmlFor="point-floor" hint="Leave blank for a building-wide point.">
            <Select id="point-floor" value={floorId} onChange={(event) => setFloorId(event.target.value)}>
              <option value="">Building-wide</option>
              {floors.map((floor) => (
                <option key={floor.id} value={floor.id}>
                  {floor.label} (level {floor.floorNumber})
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
          {EVACUATION_POINT_META[pointType].description}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Capacity" htmlFor="point-capacity" error={errors.capacity} hint="Optional. People the point can hold.">
            <Input
              id="point-capacity"
              inputMode="numeric"
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              invalid={Boolean(errors.capacity)}
              placeholder="20"
            />
          </FormField>
          <div className="flex items-end">
            <CheckboxCard
              checked={wheelchairAccessible}
              onChange={setWheelchairAccessible}
              label="Step-free / wheelchair accessible"
              description="The route or waiting area can be used without stairs."
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Latitude" htmlFor="point-latitude" error={errors.latitude} hint="Optional geographic coordinate.">
            <Input
              id="point-latitude"
              inputMode="decimal"
              value={latitude}
              onChange={(event) => setLatitude(event.target.value)}
              invalid={Boolean(errors.latitude)}
            />
          </FormField>
          <FormField label="Longitude" htmlFor="point-longitude" error={errors.longitude} hint="Optional geographic coordinate.">
            <Input
              id="point-longitude"
              inputMode="decimal"
              value={longitude}
              onChange={(event) => setLongitude(event.target.value)}
              invalid={Boolean(errors.longitude)}
            />
          </FormField>
        </div>

        <FormField label="Description" htmlFor="point-description" error={errors.description} hint="What makes this point distinct?">
          <Textarea
            id="point-description"
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Double fire door at the east end of the main corridor."
          />
        </FormField>

        <FormField label="Instructions" htmlFor="point-instructions" error={errors.instructions} hint="Short, plain-language guidance.">
          <Textarea
            id="point-instructions"
            rows={3}
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            placeholder="Turn right out of the elevator, follow the green markers, and use the stairs to ground level."
          />
        </FormField>
      </form>
    </Modal>
  );
}
