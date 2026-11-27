import { Link } from "react-router";
import { loginSchema } from "../../shared/auth";
import { useAuth } from "../auth";
import { Button, ErrorMessage, Field } from "../components/ui";
import { useZodForm } from "../useZodForm";

export function LoginPage() {
  const { login } = useAuth();
  const form = useZodForm(loginSchema, login);

  return (
    <form onSubmit={form.onSubmit} noValidate className="mx-auto max-w-sm space-y-4">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <ErrorMessage message={form.formError} />
      <Field label="Email" name="email" type="email" autoComplete="email" error={form.errorFor("email")} />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        error={form.errorFor("password")}
      />
      <Button type="submit" disabled={form.pending} className="w-full">
        Log in
      </Button>
      <p className="text-sm">
        No account?{" "}
        <Link to="/signup" className="text-indigo-700 underline">
          Sign up
        </Link>
      </p>
    </form>
  );
}
