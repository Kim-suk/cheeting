import { useEffect, useMemo, useState } from "react";
import { formatMessageTime, getMessageDate } from "../../utils/date";

function SideIcon({ kind }) {
  if (kind === "user") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4.2" fill="currentColor" />
        <path d="M4.8 19.4c0-3.9 3.3-6.2 7.2-6.2s7.2 2.3 7.2 6.2" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "chat") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 4.5c-4.7 0-8.5 3.1-8.5 7s3.1 6.2 5.2 6.8l-.7 3.2 3.5-2.5H12c4.7 0 8.5-3.1 8.5-7s-3.8-7-8.5-7Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (kind === "smile") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="9.1" cy="10" r="1" fill="currentColor" />
        <circle cx="14.9" cy="10" r="1" fill="currentColor" />
        <path d="M8.5 14c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "bell") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 4.7a5 5 0 0 0-5 5v2.1c0 1.1-.4 2.2-1.2 3L4.8 16h14.4l-1.1-1.2c-.8-.8-1.2-1.9-1.2-3V9.7a5 5 0 0 0-5-5Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M10.1 18.1a2.2 2.2 0 0 0 3.8 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 8.3v1.8m4 1.9-1.5.8.1 1.7-1.8-.2-.8 1.5-1.5-.8-1.5.8-.8-1.5-1.8.2.1-1.7-1.5-.8 1.5-.8-.1-1.7 1.8.2.8-1.5 1.5.8 1.5-.8.8 1.5 1.8-.2-.1 1.7 1.5.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function getInitials(label) {
  const value = (label || "?").trim();
  return value.slice(0, 1).toUpperCase();
}

function getDirectTarget(room, currentUser) {
  return (room.members || []).find((member) => member.id !== currentUser?.id) || room.members?.[0];
}

export default function ChatRoomList({
  rooms,
  activeRoomId,
  onSelectRoom,
  currentUser,
  users,
  isUsersLoading,
  isStartingDirectChat,
  onStartDirectChat,
  selectedMenu,
  onSelectMenu,
  unreadCount,
  onLogout,
  onCreateRoom,
  onDeleteRoom,
  onDeleteFriend,
  onOpenSettings
}) {
  const [keyword, setKeyword] = useState("");
  const [contextMenu, setContextMenu] = useState(null);

  const availableUsers = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();
    const baseUsers = (users || []).filter((user) => user.id !== currentUser?.id);
    if (!normalizedKeyword) {
      return baseUsers;
    }
    return baseUsers.filter((user) =>
      [user.nickname, user.email].filter(Boolean).join(" ").toLowerCase().includes(normalizedKeyword)
    );
  }, [users, currentUser, keyword]);

  const sortedRooms = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();
    const nextRooms = [...rooms].sort((left, right) => {
      const leftTime = getMessageDate(left.last_message?.created_at || left.created_at)?.getTime() || 0;
      const rightTime = getMessageDate(right.last_message?.created_at || right.created_at)?.getTime() || 0;
      return rightTime - leftTime;
    });

    if (!normalizedKeyword) {
      return nextRooms;
    }

    return nextRooms.filter((room) => {
      const target = [room.name, room.last_message?.content, ...(room.members || []).map((member) => member.nickname)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return target.includes(normalizedKeyword);
    });
  }, [rooms, keyword]);

  useEffect(() => {
    function handleWindowClick() {
      setContextMenu(null);
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setContextMenu(null);
      }
    }

    window.addEventListener("click", handleWindowClick);
    window.addEventListener("contextmenu", handleWindowClick);
    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("click", handleWindowClick);
      window.removeEventListener("contextmenu", handleWindowClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function openContextMenu(event, room, kind = "room") {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      item: room,
      kind,
      x: event.clientX,
      y: event.clientY
    });
  }

  function handleDeleteClick() {
    if (!contextMenu?.item) {
      return;
    }
    if (contextMenu.kind === "friend") {
      onDeleteFriend?.(contextMenu.item);
    } else {
      onDeleteRoom?.(contextMenu.item);
    }
    setContextMenu(null);
  }

  function renderAvatar(label, imageUrl, extraClassName = "") {
    return imageUrl ? (
      <img className={`list-avatar ${extraClassName}`.trim()} src={imageUrl} alt={label} />
    ) : (
      <div className={`list-avatar fallback ${extraClassName}`.trim()}>{getInitials(label)}</div>
    );
  }

  function renderUsersPanel() {
    return (
      <>
        <div className="list-header">
          <div>
            <h2 className="list-title">Friends</h2>
            <p className="list-subtitle">Registered users you can chat with</p>
          </div>
          <div className="list-header-actions">
            <button className="list-icon-button" type="button" title="Search users">
              S
            </button>
            <button className="list-icon-button" type="button" title="New chat" onClick={onCreateRoom}>
              +
            </button>
          </div>
        </div>

        {currentUser && (
          <section className="list-section profile-section">
            <div className="section-caption">My Profile</div>
            <div className="profile-summary-item">
              {renderAvatar(currentUser.nickname, currentUser.profile_image, "large")}
              <div className="list-item-copy">
                <strong>{currentUser.nickname}</strong>
                <span>{currentUser.email || "Signed in user"}</span>
              </div>
            </div>
          </section>
        )}

        <section className="list-section">
          <div className="section-heading-row">
            <div className="section-caption">Friends</div>
            <span className="section-count">{availableUsers.length}</span>
          </div>
          <div className="room-search-box compact">
            <input
              className="room-search-input"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Search friends"
            />
          </div>
          <div className="list-scroll-area plain">
            {isUsersLoading && <div className="room-empty-state">Loading users...</div>}
            {!isUsersLoading &&
              availableUsers.map((user) => (
                <button
                  key={user.id}
                  className="friend-list-item"
                  onClick={() => onStartDirectChat(user)}
                  onContextMenu={(event) => openContextMenu(event, user, "friend")}
                  type="button"
                  disabled={isStartingDirectChat}
                >
                  {renderAvatar(user.nickname, user.profile_image)}
                  <div className="list-item-copy">
                    <strong>{user.nickname}</strong>
                    <span>{user.email || "Start a conversation"}</span>
                  </div>
                  <span className="list-item-action">Chat</span>
                </button>
              ))}
            {!isUsersLoading && !availableUsers.length && (
              <div className="room-empty-state">No users found.</div>
            )}
          </div>
        </section>
      </>
    );
  }

  function renderRoomsPanel() {
    return (
      <>
        <div className="list-header">
          <div>
            <h2 className="list-title">Chats</h2>
            <p className="list-subtitle">Recent rooms and unread messages</p>
          </div>
          <div className="list-header-actions">
            {unreadCount > 0 && <span className="notification-badge">Unread {unreadCount}</span>}
            <button className="list-icon-button" type="button" title="New room" onClick={onCreateRoom}>
              +
            </button>
          </div>
        </div>

        <div className="room-search-box compact">
          <input
            className="room-search-input"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="Search chats"
          />
        </div>

        <div className="list-scroll-area plain">
          {sortedRooms.map((room) => {
            const directTarget = room.room_type === "direct" ? getDirectTarget(room, currentUser) : null;
            const roomLabel = room.name || directTarget?.nickname || "Untitled Room";
            const roomSubtext =
              room.last_message?.content ||
              (room.last_message?.file_name
                ? room.last_message.file_name
                : room.last_message?.image_url
                  ? "Image"
                  : room.room_type === "group"
                    ? "No messages yet"
                    : "Start chatting");

            return (
              <button
                key={room.id}
                className={`chat-list-item ${activeRoomId === room.id ? "active" : ""}`}
                onClick={() => onSelectRoom(room.id)}
                onContextMenu={(event) => openContextMenu(event, room)}
                type="button"
              >
                {renderAvatar(roomLabel, directTarget?.profile_image)}
                <div className="list-item-main">
                  <div className="list-item-topline">
                    <strong>{roomLabel}</strong>
                    <span className="room-list-time">{formatMessageTime(room.last_message?.created_at || room.created_at)}</span>
                  </div>
                  <div className="list-item-bottomline">
                    <span className="list-item-preview">{roomSubtext}</span>
                    {room.unread_count > 0 && <span className="badge">{room.unread_count}</span>}
                  </div>
                </div>
              </button>
            );
          })}
          {!sortedRooms.length && <div className="room-empty-state">No rooms found.</div>}
        </div>
      </>
    );
  }

  function renderMorePanel() {
    return (
      <>
        <div className="list-header">
          <div>
            <h2 className="list-title">More</h2>
            <p className="list-subtitle">Profile and quick actions</p>
          </div>
        </div>

        <div className="more-panel">
          <div className="profile-summary-card">
            {renderAvatar(currentUser?.nickname, currentUser?.profile_image, "large")}
            <div className="list-item-copy">
              <strong>{currentUser?.nickname}</strong>
              <span>{currentUser?.email || "Social account"}</span>
              <span>Provider: {currentUser?.oauth_provider}</span>
            </div>
          </div>

          <div className="more-menu-list">
            <button className="more-menu-item" type="button" onClick={onOpenSettings}>
              <span>Settings</span>
              <small>Manage your account and preferences</small>
            </button>
            <button className="more-menu-item" type="button">
              <span>Notifications</span>
              <small>Manage alerts later</small>
            </button>
            <button className="more-menu-item danger" type="button" onClick={onLogout}>
              <span>Logout</span>
              <small>Sign out from this device</small>
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <aside className="side-menu">
        <div className="side-menu-top">
          <button
            className={`side-menu-item ${selectedMenu === "users" ? "active" : ""}`}
            onClick={() => onSelectMenu("users")}
            type="button"
            title="Friends"
          >
            <span className="side-menu-glyph"><SideIcon kind="user" /></span>
          </button>
          <button
            className={`side-menu-item ${selectedMenu === "rooms" ? "active" : ""}`}
            onClick={() => onSelectMenu("rooms")}
            type="button"
            title="Chats"
          >
            <span className="side-menu-glyph"><SideIcon kind="chat" /></span>
            {unreadCount > 0 && <span className="side-menu-badge">{unreadCount}</span>}
          </button>
         
          <button
            className={`side-menu-item ${selectedMenu === "more" ? "active" : ""}`}
            onClick={() => onSelectMenu("more")}
            type="button"
            title="More"
          >
            <span className="side-menu-glyph">...</span>
          </button>
        </div>

        <div className="side-menu-bottom">
          <button className="side-menu-item muted" type="button" title="Emoji">
            <span className="side-menu-glyph"><SideIcon kind="smile" /></span>
          </button>
          <button className="side-menu-item muted" type="button" title="Alerts">
            <span className="side-menu-glyph"><SideIcon kind="bell" /></span>
          </button>
          <button className="side-menu-item muted" type="button" title="Settings" onClick={onOpenSettings}>
            <span className="side-menu-glyph"><SideIcon kind="settings" /></span>
          </button>
        </div>
      </aside>

      <aside className="room-list kakao-panel">
        {selectedMenu === "users" && renderUsersPanel()}
        {selectedMenu === "rooms" && renderRoomsPanel()}
        {selectedMenu === "more" && renderMorePanel()}
      </aside>
      {contextMenu && (
        <div
          className="room-context-menu"
          style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
          onClick={(event) => event.stopPropagation()}
        >
          <button className="room-context-item danger" type="button" onClick={handleDeleteClick}>
            {contextMenu.kind === "friend" ? "Delete friend" : "Delete chat room"}
          </button>
        </div>
      )}
    </>
  );
}
