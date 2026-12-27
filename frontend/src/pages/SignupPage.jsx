import { useState } from "react";
import { signup } from "../api/auth";
import AuthLayout from "../components/auth/AuthLayout";
import { getErrorMessage } from "../utils/error";
import { MAX_PASSWORD_LENGTH, validatePassword } from "../utils/password";

export default function SignupPage({ onNavigate }) {
  const [form, setForm] = useState({
    nickname: "",
    email: "",
    password: "",
    confirmPassword: ""
  });
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccessMessage("");

    if (!/\S+@\S+\.\S+/.test(form.email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!form.nickname.trim()) {
      setError("Please enter a nickname.");
      return;
    }

    if (form.nickname.trim().length < 2) {
      setError("Nickname must be at least 2 characters long.");
      return;
    }

    const passwordError = validatePassword(form.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await signup({
        nickname: form.nickname.trim(),
        email: form.email.trim(),
        password: form.password
      });

      setSuccessMessage("Sign up complete. Redirecting to the login page.");

      setTimeout(() => {
        onNavigate("/login", {
          replace: true,
          state: {
            message: "Sign up complete. Please log in.",
            email: form.email.trim()
          }
        });
      }, 800);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Sign up failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      mode="signup"
      toggle={() => onNavigate("/login")}
      title="Sign Up"
      subtitle="Enter a few details to join the chat right away."
      footer={
        <button className="auth-link-button" type="button" onClick={() => onNavigate("/login")}>
          Already have an account? Log in
        </button>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field">
          <span>Nickname</span>
          <input
            value={form.nickname}
            onChange={(event) => updateField("nickname", event.target.value)}
            placeholder="What should we call you?"
            maxLength={50}
            required
          />
        </label>

        <div className="auth-helper-text">At least 2 characters. This will be displayed in chat rooms.</div>

        <label className="auth-field">
          <span>Email</span>
          <input
            value={form.email}
            onChange={(event) => updateField("email", event.target.value)}
            placeholder="name@example.com"
            type="email"
            maxLength={100}
            required
          />
        </label>

        <label className="auth-field">
          <span>Password</span>
          <input
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
            placeholder="8 to 32 characters"
            type="password"
            minLength={8}
            maxLength={MAX_PASSWORD_LENGTH}
            required
          />
        </label>

        <label className="auth-field">
          <span>Confirm Password</span>
          <input
            value={form.confirmPassword}
            onChange={(event) => updateField("confirmPassword", event.target.value)}
            placeholder="Please re-enter your password"
            type="password"
            minLength={8}
            maxLength={MAX_PASSWORD_LENGTH}
            required
          />
        </label>

        {successMessage && <div className="auth-success">{successMessage}</div>}
        {error && <div className="auth-error">{error}</div>}

        <button className="auth-submit-button" disabled={loading} type="submit">
          {loading ? "Creating account..." : "Sign Up"}
        </button>
      </form>
    </AuthLayout>
  );
}