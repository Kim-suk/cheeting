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
      setError("올바른 이메일 주소를 입력해주세요.");
      return;
    }

    if (!form.nickname.trim()) {
      setError("닉네임을 입력해주세요.");
      return;
    }

    if (form.nickname.trim().length < 2) {
      setError("닉네임은 2자 이상이어야 합니다.");
      return;
    }

    const passwordError = validatePassword(form.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    setLoading(true);

    try {
      await signup({
        nickname: form.nickname.trim(),
        email: form.email.trim(),
        password: form.password
      });

      setSuccessMessage("회원가입이 완료되었습니다. 로그인 화면으로 이동합니다.");

      setTimeout(() => {
        onNavigate("/login", {
          replace: true,
          state: {
            message: "회원가입이 완료되었습니다. 로그인해주세요.",
            email: form.email.trim()
          }
        });
      }, 800);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "회원가입에 실패했습니다."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      mode="signup"
      toggle={() => onNavigate("/login")}
      title="Sign Up"
      subtitle="간단한 정보만 입력하고 대화 공간에 바로 참여해보세요."
      footer={
        <button className="auth-link-button" type="button" onClick={() => onNavigate("/login")}>
          이미 계정이 있나요? 로그인
        </button>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field">
          <span>닉네임</span>
          <input
            value={form.nickname}
            onChange={(event) => updateField("nickname", event.target.value)}
            placeholder="어떻게 불러드릴까요?"
            maxLength={50}
            required
          />
        </label>

        <div className="auth-helper-text">2자 이상, 대화방에서 표시될 이름을 입력해주세요.</div>

        <label className="auth-field">
          <span>이메일</span>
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
          <span>비밀번호</span>
          <input
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
            placeholder="8자 이상 32자 이하"
            type="password"
            minLength={8}
            maxLength={MAX_PASSWORD_LENGTH}
            required
          />
        </label>

        <label className="auth-field">
          <span>비밀번호 확인</span>
          <input
            value={form.confirmPassword}
            onChange={(event) => updateField("confirmPassword", event.target.value)}
            placeholder="비밀번호를 다시 입력해주세요"
            type="password"
            minLength={8}
            maxLength={MAX_PASSWORD_LENGTH}
            required
          />
        </label>

        {successMessage && <div className="auth-success">{successMessage}</div>}
        {error && <div className="auth-error">{error}</div>}

        <button className="auth-submit-button" disabled={loading} type="submit">
          {loading ? "계정 생성 중..." : "회원가입"}
        </button>
      </form>
    </AuthLayout>
  );
}
