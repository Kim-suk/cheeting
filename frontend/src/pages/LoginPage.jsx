import { useEffect, useState } from "react";
import { fetchGoogleAuthUrl, fetchKakaoAuthUrl, fetchNaverAuthUrl, login } from "../api/auth";
import AuthLayout from "../components/auth/AuthLayout";
import SocialLoginButtons from "../components/auth/SocialLoginButtons";
import { getErrorMessage } from "../utils/error";
import { validatePassword } from "../utils/password";
import { setToken } from "../utils/storage";

export default function LoginPage({ onNavigate, onAuthenticated, routeState }) {
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState("");
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (routeState?.email) {
      setForm((current) => ({
        ...current,
        email: routeState.email
      }));
    }

    if (routeState?.message) {
      setSuccessMessage(routeState.message);
    }
  }, [routeState]);

  function updateField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccessMessage("");

    const passwordError = validatePassword(form.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);
    try {
      const result = await login({
        email: form.email.trim(),
        password: form.password
      });

      setToken(result.access_token);
      onAuthenticated(result.user);
      onNavigate("/chat", { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Login failed."));
    } finally {
      setLoading(false);
    }
  }

  async function handleSocialLogin(provider) {
    const authUrlFetchers = {
      google: fetchGoogleAuthUrl,
      kakao: fetchKakaoAuthUrl,
      naver: fetchNaverAuthUrl
    };
    const fallbackMessages = {
      google: "Google login failed.",
      kakao: "Kakao login failed.",
      naver: "Naver login failed."
    };

    setError("");
    setSuccessMessage("");
    setSocialLoading(provider);

    try {
      const { auth_url: authUrl } = await authUrlFetchers[provider]();
      const state = new URL(authUrl).searchParams.get("state");
      if (!state) throw new Error("Missing OAuth state");
      sessionStorage.setItem("oauth_state", state);
      window.location.href = authUrl;
    } catch (requestError) {
      setError(getErrorMessage(requestError, fallbackMessages[provider]));
    } finally {
      setSocialLoading("");
    }
  }

  return (
    <AuthLayout
      mode="login"
      toggle={() => onNavigate("/signup")}
      title="Log In"
      subtitle="Use your email or a social provider to enter the conversation."
      footer={
        <>
          <button className="auth-link-button" type="button" onClick={() => onNavigate("/signup")}>
            Create account
          </button>
          <span className="auth-link-muted">Find ID</span>
          <span className="auth-link-muted">Reset password</span>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit}>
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
            maxLength={32}
            required
          />
        </label>

        {successMessage && <div className="auth-success">{successMessage}</div>}
        {error && <div className="auth-error">{error}</div>}

        <button className="auth-submit-button" disabled={loading} type="submit">
          {loading ? "Logging in..." : "Log In"}
        </button>
      </form>

      <div className="auth-divider">or continue with</div>

      <SocialLoginButtons
        onGoogle={() => handleSocialLogin("google")}
        onKakao={() => handleSocialLogin("kakao")}
        onNaver={() => handleSocialLogin("naver")}
        loading={socialLoading}
      />
    </AuthLayout>
  );
}
