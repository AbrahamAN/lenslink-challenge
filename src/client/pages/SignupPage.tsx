import { Link } from "react-router";
import { signupSchema } from "../../shared/auth";
import { useAuth } from "../auth";
import { Button, ErrorMessage, Field } from "../components/ui";
import { useZodForm } from "../useZodForm";

const roleOptions = [
  { value: "client", label: "Book a photographer" },
  { value: "photographer", label: "Offer photography" },
];

export function SignupPage() {
  const { signup } = useAuth();
  const form = useZodForm(signupSchema, signup);
  const roleError = form.errorFor("role");

  return (
    <form onSubmit={form.onSubmit} noValidate className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <ErrorMessage message={form.formError} />
      <fieldset>
        <legend className="mb-1 text-sm font-medium">I want to</legend>
        {roleOptions.map((option) => (
          <label key={option.value} className="flex items-center gap-2 py-1">
            <input type="radio" name="role" value={option.value} defaultChecked={option.value === "client"} />
            {option.label}
          </label>
        ))}
        {roleError && <p className="mt-1 text-sm text-red-700">{roleError}</p>}
      </fieldset>
      <Field label="Name" name="name" autoComplete="name" error={form.errorFor("name")} />
      <Field label="Email" name="email" type="email" autoComplete="email" error={form.errorFor("email")} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        error={form.errorFor("password")}
      />
      <Button type="submit" disabled={form.pending} className="w-full">
        Sign up
      </Button>
      <p className="text-sm">
        Already registered?{" "}
        <Link to="/login" className="text-indigo-700 underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
