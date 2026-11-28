import { Accessibility, ArrowRight, Building2, Check, Radio, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { CheckboxCard, FormField, Input } from "../components/ui/Form";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { getApiErrorMessage, getFieldErrors } from "../services/api";
import { cn } from "../utils/cn";

const roleChoices = [
  {
    value: "INDIVIDUAL",
    label: "Individual",
    description: "Build a profile and request assistance during an emergency.",
    icon: Accessibility,
    available: true,
  },
  {
    value: "ADMIN",
    label: "Administrator",
    description: "Provisioned by a building or institution.",
    icon: Building2,
    available: false,
  },
  {
    value: "RESPONDER",
    label: "Responder",
    description: "Provisioned by an emergency response organization.",
    icon: Radio,
    available: false,
  },
] as const;

export function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string> = {};
    if (!firstName.trim()) nextErrors.firstName = "First name is required.";
    if (!lastName.trim()) nextErrors.lastName = "Last name is required.";
    if (!email.trim()) {
      nextErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (password.length < 8) nextErrors.password = "Use at least 8 characters.";
    if (password !== confirmPassword) nextErrors.confirmPassword = "Passwords do not match.";
    if (phone.trim().length > 32) nextErrors.phone = "Phone must be 32 characters or fewer.";
    if (!acknowledged) nextErrors.acknowledged = "Please acknowledge the emergency-services notice.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      });
      notify("success", "Account created", `Welcome to Salama Access, ${user.firstName}.`);
      navigate("/app/individual", { replace: true });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      }
      setFormError(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0f766e]">Create your account</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Start your safety profile</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          One account for your accessibility needs, building registration, and emergency assistance history.
        </p>
      </div>

      {formError ? (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
          {formError}
        </div>
      ) : null}

      <form className="space-y-5" onSubmit={onSubmit} noValidate>
        <fieldset>
          <legend className="text-sm font-semibold text-slate-800">Account type</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {roleChoices.map(({ value, label, description, icon: Icon, available }) => (
              <label
                key={value}
                className={cn(
                  "relative flex cursor-pointer flex-col rounded-xl border p-3 transition",
                  available
                    ? "border-teal-500 bg-teal-50/60 ring-1 ring-teal-500"
                    : "cursor-not-allowed border-slate-200 bg-slate-50 opacity-75",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={value === "INDIVIDUAL"}
                  disabled={!available}
                  readOnly
                  className="sr-only"
                />
                <Icon className={cn("h-5 w-5", available ? "text-teal-700" : "text-slate-400")} aria-hidden="true" />
                <span className="mt-2 text-sm font-bold text-slate-900">{label}</span>
                <span className="mt-1 text-[11px] leading-4 text-slate-600">{description}</span>
                {available ? (
                  <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                ) : null}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Self-registration creates an individual account. Administrator and responder accounts are provisioned by an
            organization.
          </p>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" htmlFor="register-first" error={errors.firstName} required>
            <Input
              id="register-first"
              autoComplete="given-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? "register-first-error" : undefined}
            />
          </FormField>
          <FormField label="Last name" htmlFor="register-last" error={errors.lastName} required>
            <Input
              id="register-last"
              autoComplete="family-name"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? "register-last-error" : undefined}
            />
          </FormField>
        </div>

        <FormField label="Email address" htmlFor="register-email" error={errors.email} required>
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "register-email-error" : undefined}
            placeholder="you@example.com"
          />
        </FormField>

        <FormField label="Phone number" htmlFor="register-phone" error={errors.phone} hint="Optional. Used only for your account and assistance coordination.">
          <Input
            id="register-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "register-phone-error" : "register-phone-hint"}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Password" htmlFor="register-password" error={errors.password} hint="At least 8 characters." required>
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "register-password-error" : "register-password-hint"}
            />
          </FormField>
          <FormField label="Confirm password" htmlFor="register-confirm" error={errors.confirmPassword} required>
            <Input
              id="register-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              invalid={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "register-confirm-error" : undefined}
            />
          </FormField>
        </div>

        <div>
          <CheckboxCard
            checked={acknowledged}
            onChange={setAcknowledged}
            label="I understand Salama Access supports coordination but does not replace emergency services."
            description="In an immediate life-threatening emergency, call your local emergency number."
          />
          {errors.acknowledged ? (
            <p className="mt-1 text-xs font-medium text-red-700" role="alert">
              {errors.acknowledged}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={submitting}
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
        >
          {submitting ? "Creating account…" : "Create secure account"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/login" className="font-bold text-[#123f8f] hover:underline">
          Sign in
        </Link>
      </p>

      <Link to="/" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#123f8f]">
        Back to Salama Access
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
