import { Accessibility, Info, Save, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/Page";
import { EmptyState, ErrorState, PageLoader } from "../components/ui/Feedback";
import { CheckboxCard, FormField, Input, Textarea } from "../components/ui/Form";
import { Modal } from "../components/ui/Modal";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors, isNotFound } from "../services/api";
import { profileService } from "../services/salama-access";
import type { AccessibilityProfileRequest, AccessibilityProfileResponse, AccessibilityRequirement } from "../types/domain";
import { ACCESSIBILITY_REQUIREMENTS } from "../utils/domain";
import { formatDateTime } from "../utils/format";

const emptyForm: AccessibilityProfileRequest = {
  mobilityNotes: "",
  communicationNotes: "",
  preferredLanguage: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  requiresDesignatedAssistant: false,
  requirements: [],
};

export function ProfilePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [profile, setProfile] = useState<AccessibilityProfileResponse | null>(null);
  const [form, setForm] = useState<AccessibilityProfileRequest>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function load() {
    setLoading(true);
    setError(null);
    profileService
      .mine()
      .then((data) => {
        setProfile(data);
        setForm({
          mobilityNotes: data.mobilityNotes ?? "",
          communicationNotes: data.communicationNotes ?? "",
          preferredLanguage: data.preferredLanguage ?? "",
          emergencyContactName: data.emergencyContactName ?? "",
          emergencyContactPhone: data.emergencyContactPhone ?? "",
          requiresDesignatedAssistant: data.requiresDesignatedAssistant,
          requirements: data.requirements,
        });
      })
      .catch((err: unknown) => {
        if (isNotFound(err)) {
          setProfile(null);
          setForm(emptyForm);
          return;
        }
        setError(getApiErrorMessage(err));
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function toggleRequirement(requirement: AccessibilityRequirement, checked: boolean) {
    setForm((current) => ({
      ...current,
      requirements: checked
        ? [...new Set([...current.requirements, requirement])]
        : current.requirements.filter((value) => value !== requirement),
    }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if ((form.mobilityNotes ?? "").length > 2000) nextErrors.mobilityNotes = "Keep this under 2000 characters.";
    if ((form.communicationNotes ?? "").length > 2000) nextErrors.communicationNotes = "Keep this under 2000 characters.";
    if ((form.preferredLanguage ?? "").length > 40) nextErrors.preferredLanguage = "Keep this under 40 characters.";
    if ((form.emergencyContactName ?? "").length > 150) nextErrors.emergencyContactName = "Keep this under 150 characters.";
    if ((form.emergencyContactPhone ?? "").length > 32) nextErrors.emergencyContactPhone = "Keep this under 32 characters.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      const payload: AccessibilityProfileRequest = {
        mobilityNotes: form.mobilityNotes?.trim() || null,
        communicationNotes: form.communicationNotes?.trim() || null,
        preferredLanguage: form.preferredLanguage?.trim() || null,
        emergencyContactName: form.emergencyContactName?.trim() || null,
        emergencyContactPhone: form.emergencyContactPhone?.trim() || null,
        requiresDesignatedAssistant: form.requiresDesignatedAssistant,
        requirements: form.requirements,
      };
      const saved = profile ? await profileService.update(payload) : await profileService.create(payload);
      setProfile(saved);
      notify("success", profile ? "Profile updated" : "Profile created", "Your assistance requirements are saved.");
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    setDeleting(true);
    try {
      await profileService.remove();
      setProfile(null);
      setForm(emptyForm);
      setConfirmDelete(false);
      notify("success", "Profile deleted", "Your accessibility profile has been removed.");
    } catch (err) {
      notify("error", "Could not delete profile", getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <PageLoader label="Loading your accessibility profile" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Accessibility"
        title="Accessibility profile"
        description="Tell Salama Access what helps you most. These requirements are attached to assistance requests and shared only with authorized responders."
        actions={
          profile ? (
            <Button variant="secondary" onClick={() => setConfirmDelete(true)} icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}>
              Delete profile
            </Button>
          ) : null
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-950">{profile ? "Update your profile" : "Create your profile"}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {profile ? `Last updated ${formatDateTime(profile.updatedAt)}` : "You can change these details at any time."}
              </p>
            </div>
            <Badge tone={profile ? "success" : "neutral"}>{profile ? "Profile active" : "Not created"}</Badge>
          </div>

          {formError ? (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
              {formError}
            </div>
          ) : null}

          <form className="mt-5 space-y-6" onSubmit={onSubmit} noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Mobility notes" htmlFor="mobilityNotes" error={errors.mobilityNotes} hint="Optional details such as a wheelchair type, stairs, or transfer needs.">
                <Textarea
                  id="mobilityNotes"
                  value={form.mobilityNotes ?? ""}
                  onChange={(event) => setForm({ ...form, mobilityNotes: event.target.value })}
                  invalid={Boolean(errors.mobilityNotes)}
                  aria-describedby={errors.mobilityNotes ? "mobilityNotes-error" : "mobilityNotes-hint"}
                  placeholder="Example: I use a power wheelchair and cannot use stairs."
                />
              </FormField>
              <FormField label="Communication notes" htmlFor="communicationNotes" error={errors.communicationNotes} hint="How responders should communicate with you under pressure.">
                <Textarea
                  id="communicationNotes"
                  value={form.communicationNotes ?? ""}
                  onChange={(event) => setForm({ ...form, communicationNotes: event.target.value })}
                  invalid={Boolean(errors.communicationNotes)}
                  aria-describedby={errors.communicationNotes ? "communicationNotes-error" : "communicationNotes-hint"}
                  placeholder="Example: Please use short, written instructions."
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Preferred language" htmlFor="preferredLanguage" error={errors.preferredLanguage} hint="Optional language code such as en, fr, or es.">
                <Input
                  id="preferredLanguage"
                  value={form.preferredLanguage ?? ""}
                  onChange={(event) => setForm({ ...form, preferredLanguage: event.target.value })}
                  invalid={Boolean(errors.preferredLanguage)}
                  aria-describedby={errors.preferredLanguage ? "preferredLanguage-error" : "preferredLanguage-hint"}
                  placeholder="en"
                />
              </FormField>
              <div className="flex items-end">
                <CheckboxCard
                  checked={form.requiresDesignatedAssistant}
                  onChange={(checked) => setForm({ ...form, requiresDesignatedAssistant: checked })}
                  label="I need a designated assistant"
                  description="A known person should stay with me during an evacuation."
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Emergency contact name" htmlFor="emergencyContactName" error={errors.emergencyContactName}>
                <Input
                  id="emergencyContactName"
                  value={form.emergencyContactName ?? ""}
                  onChange={(event) => setForm({ ...form, emergencyContactName: event.target.value })}
                  invalid={Boolean(errors.emergencyContactName)}
                  aria-describedby={errors.emergencyContactName ? "emergencyContactName-error" : undefined}
                  placeholder="Jordan Contact"
                />
              </FormField>
              <FormField label="Emergency contact phone" htmlFor="emergencyContactPhone" error={errors.emergencyContactPhone}>
                <Input
                  id="emergencyContactPhone"
                  type="tel"
                  value={form.emergencyContactPhone ?? ""}
                  onChange={(event) => setForm({ ...form, emergencyContactPhone: event.target.value })}
                  invalid={Boolean(errors.emergencyContactPhone)}
                  aria-describedby={errors.emergencyContactPhone ? "emergencyContactPhone-error" : undefined}
                  placeholder="555-0199"
                />
              </FormField>
            </div>

            <fieldset>
              <legend className="text-sm font-bold text-slate-900">Assistance requirements</legend>
              <p className="mt-1 text-sm text-slate-600">Select everything that should be visible to a responder.</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {ACCESSIBILITY_REQUIREMENTS.map((requirement) => (
                  <CheckboxCard
                    key={requirement.value}
                    checked={form.requirements.includes(requirement.value)}
                    onChange={(checked) => toggleRequirement(requirement.value, checked)}
                    label={requirement.label}
                    description={requirement.description}
                  />
                ))}
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
              <Button type="submit" loading={saving} icon={<Save className="h-4 w-4" aria-hidden="true" />}>
                {saving ? "Saving…" : profile ? "Save changes" : "Create profile"}
              </Button>
              {profile ? (
                <Button variant="ghost" onClick={load} disabled={saving}>
                  Reset
                </Button>
              ) : null}
            </div>
          </form>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-teal-800" aria-hidden="true" />
              <h2 className="font-bold text-teal-950">Privacy and control</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-teal-900">
              Your profile is visible to you and to authorized administrators and responders. It is never included in public
              emergency lists.
            </p>
          </div>

          {profile ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-950">Profile summary</h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div>
                  <dt className="text-slate-500">Language</dt>
                  <dd className="font-semibold text-slate-900">{profile.preferredLanguage || "Not set"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Designated assistant</dt>
                  <dd className="font-semibold text-slate-900">{profile.requiresDesignatedAssistant ? "Required" : "Not required"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Requirements</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {profile.requirements.length > 0 ? (
                      profile.requirements.map((requirement) => (
                        <Badge key={requirement} tone="teal">
                          {requirement.replaceAll("_", " ").toLowerCase()}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-slate-500">None selected</span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <EmptyState
              compact
              icon={<Accessibility className="h-6 w-6" />}
              title="No profile yet"
              description="Create a profile to make SOS requests more specific and useful."
            />
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            <p className="flex items-center gap-2 font-bold text-slate-900">
              <Info className="h-4 w-4 text-[#123f8f]" aria-hidden="true" />
              Signed in as
            </p>
            <p className="mt-2">
              {user?.firstName} {user?.lastName} · {user?.email}
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete your accessibility profile?"
        description="Assistance requests already created keep their snapshotted requirements. Future requests will no longer copy your profile."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Keep profile
            </Button>
            <Button variant="danger" loading={deleting} onClick={onDelete}>
              Delete profile
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-slate-600">
          You can create a new profile later. This action cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
