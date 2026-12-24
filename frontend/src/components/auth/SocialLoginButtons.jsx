import SocialIconButton from "./SocialIconButton";

export default function SocialLoginButtons({ onGoogle, onKakao, onNaver, loading }) {
  const isLoading = Boolean(loading);

  return (
    <div className="social-login-row">
      <SocialIconButton label="Google login" brand="google" icon="G" onClick={onGoogle} disabled={isLoading} />
      <SocialIconButton label="Kakao login" brand="kakao" icon="K" onClick={onKakao} disabled={isLoading} />
      <SocialIconButton label="Naver login" brand="naver" icon="N" onClick={onNaver} disabled={isLoading} />
    </div>
  );
}
