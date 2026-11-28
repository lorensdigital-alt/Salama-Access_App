import { useEffect, useState, type FormEvent } from "react";
import { useToast } from "../../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../../services/api";
import { buildingService } from "../../services/salama-access";
import type { BuildingRequest, BuildingResponse } from "../../types/domain";
import { Button } from "../ui/Button";
import { FormField, Input, Textarea } from "../ui/Form";
import { Modal } from "../ui/Modal";

interface BuildingFormDialogProps {
  open: boolean;
  building?: BuildingResponse | null;
  onClose: () => void;
  onSaved: (building: BuildingResponse) => void;
}

interface BuildingFormState {
  name: string;
  addressLine: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  latitude: string;
  longitude: string;
  description: string;
  evacuationInformation: string;
}

const emptyForm: BuildingFormState = {
  name: "",
  addressLine: "",
  city: "",
  region: "",
  postalCode: "",
  country: "",
  latitude: "",
  longitude: "",
  description: "",
  evacuationInformation: "",
};

function optionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function BuildingFormDialog({ open, building, onClose, onSaved }: BuildingFormDialogProps) {
  const { notify } = useToast();
  const [form, setForm] = useState<BuildingFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setErrors({});
    setFormError(null);
    setForm(
      building
        ? {
            name: building.name,
            addressLine: building.addressLine,
            city: building.city,
            region: building.region ?? "",
            postalCode: building.postalCode ?? "",
            country: building.country ?? "",
            latitude: building.latitude === null ? "" : String(building.latitude),
            longitude: building.longitude === null ? "" : String(building.longitude),
            description: building.description ?? "",
            evacuationInformation: building.evacuationInformation ?? "",
          }
        : emptyForm,
    );
  }, [building, open]);

  function update<K extends keyof BuildingFormState>(key: K, value: BuildingFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = "Building name is required.";
    if (!form.addressLine.trim()) nextErrors.addressLine = "Street address is required.";
    if (!form.city.trim()) nextErrors.city = "City is required.";
    const latitude = optionalNumber(form.latitude);
    const longitude = optionalNumber(form.longitude);
    if (form.latitude.trim() && (latitude === null || latitude < -90 || latitude > 90)) {
      nextErrors.latitude = "Use a latitude between -90 and 90.";
    }
    if (form.longitude.trim() && (longitude === null || longitude < -180 || longitude > 180)) {
      nextErrors.longitude = "Use a longitude between -180 and 180.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const payload: BuildingRequest = {
      name: form.name.trim(),
      addressLine: form.addressLine.trim(),
      city: form.city.trim(),
      region: form.region.trim() || null,
      postalCode: form.postalCode.trim() || null,
      country: form.country.trim() || null,
      latitude,
      longitude,
      description: form.description.trim() || null,
      evacuationInformation: form.evacuationInformation.trim() || null,
    };

    setSaving(true);
    try {
      const saved = building ? await buildingService.update(building.id, payload) : await buildingService.create(payload);
      notify("success", building ? "Building updated" : "Building created", `${saved.name} is ready for floors and evacuation points.`);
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
      title={building ? "Edit building" : "Create a building"}
      description="Buildings are the anchor for floors, evacuation points, incidents, and occupants."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="building-form" loading={saving}>
            {building ? "Save building" : "Create building"}
          </Button>
        </>
      }
    >
      {formError ? (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form id="building-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <FormField label="Building name" htmlFor="building-name" error={errors.name} required>
          <Input
            id="building-name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            invalid={Boolean(errors.name)}
            placeholder="Harbor Hall"
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Street address" htmlFor="building-address" error={errors.addressLine} required>
            <Input
              id="building-address"
              value={form.addressLine}
              onChange={(event) => update("addressLine", event.target.value)}
              invalid={Boolean(errors.addressLine)}
              placeholder="120 Harbor Street"
            />
          </FormField>
          <FormField label="City" htmlFor="building-city" error={errors.city} required>
            <Input
              id="building-city"
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              invalid={Boolean(errors.city)}
              placeholder="Portland"
            />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Region / state" htmlFor="building-region" error={errors.region}>
            <Input id="building-region" value={form.region} onChange={(event) => update("region", event.target.value)} />
          </FormField>
          <FormField label="Postal code" htmlFor="building-postal" error={errors.postalCode}>
            <Input id="building-postal" value={form.postalCode} onChange={(event) => update("postalCode", event.target.value)} />
          </FormField>
          <FormField label="Country" htmlFor="building-country" error={errors.country}>
            <Input id="building-country" value={form.country} onChange={(event) => update("country", event.target.value)} />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Latitude" htmlFor="building-latitude" error={errors.latitude} hint="Optional. Used for the operations map.">
            <Input
              id="building-latitude"
              inputMode="decimal"
              value={form.latitude}
              onChange={(event) => update("latitude", event.target.value)}
              invalid={Boolean(errors.latitude)}
              placeholder="45.5152"
            />
          </FormField>
          <FormField label="Longitude" htmlFor="building-longitude" error={errors.longitude} hint="Optional. Used for the operations map.">
            <Input
              id="building-longitude"
              inputMode="decimal"
              value={form.longitude}
              onChange={(event) => update("longitude", event.target.value)}
              invalid={Boolean(errors.longitude)}
              placeholder="-122.6784"
            />
          </FormField>
        </div>

        <FormField label="Building description" htmlFor="building-description" error={errors.description} hint="Optional context for staff and responders.">
          <Textarea
            id="building-description"
            rows={3}
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="Six-storey mixed-use building with a public atrium."
          />
        </FormField>

        <FormField
          label="Approved evacuation information"
          htmlFor="building-evacuation"
          error={errors.evacuationInformation}
          hint="Shown to registered occupants during activations. Do not include unverified routes."
        >
          <Textarea
            id="building-evacuation"
            rows={4}
            value={form.evacuationInformation}
            onChange={(event) => update("evacuationInformation", event.target.value)}
            placeholder="Use the nearest marked exit. Refuge areas are located at each stair landing. Assembly point: north courtyard."
          />
        </FormField>
      </form>
    </Modal>
  );
}
