import NotificationBadge from "./NotificationBadge";

export default function Header({ user, unreadCount, onLogout }) {
  return (
    <header className="app-header">
      <div>
        <div className="eyebrow">Realtime Chat</div>
        <h1>Team Messenger</h1>
      </div>
      <div className="header-actions">
        <NotificationBadge count={unreadCount} />
        {user && (
          <div className="user-chip">
            {user.profile_image && <img src={user.profile_image} alt={user.nickname} />}
            <span>{user.nickname}</span>
          </div>
        )}
        <button className="ghost-button" onClick={onLogout} type="button">
          Logout
        </button>
      </div>
    </header>
  );
}
