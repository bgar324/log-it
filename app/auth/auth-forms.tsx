import Link from "next/link";
import type { HTMLInputTypeAttribute } from "react";
import { PasswordField } from "../components/password-field";

type Mode = "signin" | "register";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  missing_fields: "Please complete all required fields.",
  invalid_email: "Use a valid email address.",
  email_mismatch: "Email and confirm email do not match.",
  invalid_username:
    "Username must be 3-24 chars and only letters, numbers, or underscores.",
  weak_password: "Password must be at least 8 characters.",
  password_mismatch: "Password and confirm password do not match.",
  account_exists: "An account with that email or username already exists.",
  invalid_credentials: "Username or password is incorrect.",
  invalid_request: "Unable to validate that request.",
  service_unavailable: "Service is temporarily unavailable. Please try again.",
  server_error: "Something went wrong. Please try again.",
};

export function AuthForms({ mode, error }: { mode: Mode; error?: string }) {
  const errorMessage = error
    ? (AUTH_ERROR_MESSAGES[error] ?? "Unable to process that request.")
    : null;

  return (
    <>
      {errorMessage ? (
        <p className="auth-alert" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <div className="auth-switch">
        <Link
          href="/?mode=signin"
          className="switch-option"
          data-active={mode === "signin"}
          aria-current={mode === "signin" ? "page" : undefined}
        >
          Sign in
        </Link>
        <Link
          href="/?mode=register"
          className="switch-option"
          data-active={mode === "register"}
          aria-current={mode === "register" ? "page" : undefined}
        >
          Register
        </Link>
      </div>

      {mode === "register" ? <RegisterForm /> : <SignInForm />}
    </>
  );
}

function RegisterForm() {
  return (
    <form className="form" method="post" action="/auth/register">
      <div className="form-grid form-grid-two">
        <Field
          id="firstName"
          label="First name"
          name="firstName"
          autoComplete="given-name"
        />
        <Field
          id="lastName"
          label="Last name"
          name="lastName"
          autoComplete="family-name"
        />
      </div>

      <Field
        id="username"
        label="Username"
        name="username"
        autoComplete="off"
      />
      <div className="form-grid form-grid-two">
        <Field
          id="email"
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
        />
        <Field
          id="confirmEmail"
          label="Confirm email"
          name="confirmEmail"
          type="email"
          autoComplete="email"
        />
      </div>
      <div className="form-grid form-grid-two">
        <PasswordField
          id="password"
          label="Password"
          name="password"
          autoComplete="new-password"
          minLength={8}
        />
        <PasswordField
          id="confirmPassword"
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          minLength={8}
        />
      </div>

      <button type="submit" className="btn btn-primary">
        Create account
      </button>
    </form>
  );
}

function SignInForm() {
  return (
    <form className="form" method="post" action="/auth/signin">
      <Field
        id="signinUsername"
        label="Username"
        name="signinUsername"
        autoComplete="username"
      />
      <PasswordField
        id="signinPassword"
        label="Password"
        name="signinPassword"
        autoComplete="current-password"
        minLength={8}
      />
      <button type="submit" className="btn btn-primary">
        Sign in
      </button>
    </form>
  );
}

type FieldProps = {
  id: string;
  label: string;
  name: string;
  type?: HTMLInputTypeAttribute;
  autoComplete?: string;
  minLength?: number;
};

function Field({
  id,
  label,
  name,
  type = "text",
  autoComplete = "off",
  minLength,
}: FieldProps) {
  return (
    <label className="field" htmlFor={id}>
      <span className="label">{label}</span>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        className="input"
        placeholder=" "
        minLength={minLength}
        required
      />
    </label>
  );
}
