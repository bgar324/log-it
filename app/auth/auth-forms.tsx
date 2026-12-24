import Link from "next/link";
import type { HTMLInputTypeAttribute } from "react";
import { PasswordField } from "../components/password-field";

type Mode = "signin" | "register";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  missing_fields: "Please complete all required fields.",
  invalid_email: "Use a valid email address.",
  invalid_username:
    "Username must be 3-24 chars and only letters, numbers, or underscores.",
  invalid_name: "Please enter a valid first and last name.",
  weak_password: "Password must be at least 8 characters.",
  account_exists: "An account with that email or username already exists.",
  invalid_credentials: "Username or password is incorrect.",
  invalid_request: "Refresh the page and try again.",
  service_unavailable: "Service is temporarily unavailable. Please try again.",
  server_error: "Something went wrong. Please try again.",
};

export function AuthForms({ mode, error, onSelect }: {
  mode: Mode;
  error?: string;
  onSelect: (mode: Mode) => void;
}) {
  const errorMessage = error
    ? (Object.hasOwn(AUTH_ERROR_MESSAGES, error) ? AUTH_ERROR_MESSAGES[error] : "Please try again.")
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
          prefetch={false}
          onNavigate={(event) => {
            event.preventDefault();
            onSelect("signin");
          }}
          href="/?mode=signin"
          className="switch-option"
          data-active={mode === "signin"}
          aria-current={mode === "signin" ? "page" : undefined}
        >
          Sign in
        </Link>
        <Link
          prefetch={false}
          onNavigate={(event) => {
            event.preventDefault();
            onSelect("register");
          }}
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

      {/* Honeypot field to catch automated spam signups. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="sr-only"
      />

      <Field
        id="username"
        label="Username"
        name="username"
        autoComplete="off"
      />
      <Field
        id="email"
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
      />
      <PasswordField
        id="password"
        label="Password"
        name="password"
        autoComplete="new-password"
        minLength={8}
      />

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
