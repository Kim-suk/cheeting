export default function LoginButton({ onClick, disabled }) {
  return (
    <button className="google-login-button" onClick={onClick} disabled={disabled} type="button">
      Google로 로그인
    </button>
  );
}
