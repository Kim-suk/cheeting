import { useEffect, useMemo, useRef, useState } from "react";
import { deleteFriend, fetchUsers, logout, updateProfileImage } from "../api/auth";
import { fetchMessages } from "../api/messages";
import { fetchNotifications, markNotificationsRead } from "../api/notifications";
import { createRoom, deleteRoom, fetchRoom, fetchRooms } from "../api/rooms";
import { uploadImage } from "../api/upload";
import ChatRoomList from "../components/chat/ChatRoomList";
import ChatAppearance from "../components/chat/ChatAppearance";
import { readThemes, themeStyle } from "../utils/chatTheme";
import Header from "../components/common/Header";
import { useChatSocket } from "../hooks/useChatSocket";
import { useNotifications } from "../hooks/useNotifications";
import RoomPage from "./RoomPage";
import { clearToken } from "../utils/storage";

const SETTINGS_TABS = [
  { id: "account", label: "Account" },
  { id: "security", label: "Security" },
  { id: "notifications", label: "Notifications" },
  { id: "friends", label: "Friends" },
  { id: "chat", label: "채팅방 꾸미기" },
  { id: "display", label: "Display" },
  { id: "about", label: "Info" }
];

export default function ChatPage({ currentUser, onLogoutSuccess }) {
  const [user, setUser] = useState(currentUser);
  const themeKey = `chat.appearance.v1.${currentUser.id}`;
  const [themes, setThemes] = useState(() => readThemes(themeKey));

  function saveThemes(next) {
    try {
      localStorage.setItem(themeKey, JSON.stringify(next));
      setThemes(next);
      return true;
    } catch {
      return false;
    }
  }
  const [selectedMenu, setSelectedMenu] = useState("users");
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(null);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [users, setUsers] = useState([]);
  const [isUsersLoading, setIsUsersLoading] = useState(false);
  const [isStartingDirectChat, setIsStartingDirectChat] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState("account");
  const [isProfilePreviewOpen, setIsProfilePreviewOpen] = useState(false);
  const [profileUploadError, setProfileUploadError] = useState("");
  const [isProfileUploading, setIsProfileUploading] = useState(false);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState("");
  const fileInputRef = useRef(null);
  const lastReadMessageIdRef = useRef(null);
  const objectUrlRef = useRef(null);

  useEffect(() => {
    setUser(currentUser);
  }, [currentUser]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const unreadNotificationCount = useMemo(
    () => rooms.reduce((sum, room) => sum + (room.unread_count || 0), 0),
    [rooms]
  );

  useNotifications(notifications, activeRoomId);

  useEffect(() => {
    if (!isSettingsOpen && isProfilePreviewOpen) {
      setIsProfilePreviewOpen(false);
    }
  }, [isSettingsOpen, isProfilePreviewOpen]);

  useEffect(() => {
    if (!isSettingsOpen && !isProfilePreviewOpen) {
      return undefined;
    }

    function handleEscape(event) {
      if (event.key !== "Escape") {
        return;
      }
      if (isProfilePreviewOpen) {
        setIsProfilePreviewOpen(false);
        return;
      }
      setIsSettingsOpen(false);
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isSettingsOpen, isProfilePreviewOpen]);

  async function bootstrap() {
    setIsUsersLoading(true);
    try {
      const [roomList, notificationList, userList] = await Promise.all([
        fetchRooms(),
        fetchNotifications(),
        fetchUsers()
      ]);
      setRooms(roomList);
      setNotifications(notificationList);
      setUsers(userList);
    } finally {
      setIsUsersLoading(false);
    }
  }

  useEffect(() => {
    bootstrap();
  }, []);

  useEffect(() => {
    if (!activeRoomId) {
      setActiveRoom(null);
      setMessages([]);
      return;
    }

    let cancelled = false;
    async function loadRoom() {
      const [roomData, messageData] = await Promise.all([
        fetchRoom(activeRoomId),
        fetchMessages(activeRoomId)
      ]);
      if (cancelled) return;
      setActiveRoom(roomData);
      setMessages(messageData.items);
      setMessageError("");
      lastReadMessageIdRef.current = null;

      const targetNotifications = notifications.filter(
        (item) => item.room_id === activeRoomId && !item.is_read
      );
      if (targetNotifications.length) {
        await markNotificationsRead(targetNotifications.map((item) => item.id));
        setNotifications((current) =>
          current.map((item) =>
            targetNotifications.some((target) => target.id === item.id)
              ? { ...item, is_read: true }
              : item
          )
        );
      }
      setRooms(await fetchRooms());
    }

    loadRoom().catch(() => {
      if (!cancelled) setMessageError("Failed to load messages.");
    });
    return () => { cancelled = true; };
  }, [activeRoomId]);

  const { isConnected, send, sendImageAndWait } = useChatSocket(activeRoomId, {
    onMessage: (message) => {
      setMessages((current) => {
        const pendingIndex = current.findIndex(
          (item) =>
            item.client_message_id &&
            message.client_message_id &&
            item.client_message_id === message.client_message_id
        );

        if (pendingIndex >= 0) {
          return current.map((item, index) => (index === pendingIndex ? message : item));
        }

        if (current.some((item) => item.id === message.id)) {
          return current;
        }

        return [...current, message];
      });
      setRooms((current) =>
        current.map((room) =>
          room.id === message.room_id
            ? {
                ...room,
                last_message: message,
                unread_count:
                  activeRoomId === message.room_id || message.sender_id === user?.id
                    ? room.unread_count
                    : room.unread_count + 1
              }
            : room
        )
      );
      if (activeRoomId !== message.room_id && message.sender_id !== user?.id) {
        setNotifications((current) => [
          {
            id: Date.now(),
            room_id: message.room_id,
            message_id: message.id,
            user_id: user?.id,
            is_read: false,
            created_at: message.created_at
          },
          ...current
        ]);
      }
    },
    onRead: ({ read_message_ids = [], room_id, user_id, message_id }) => {
      setMessages((current) =>
        current.map((message) =>
          read_message_ids.includes(message.id) ||
          (!read_message_ids.length &&
            typeof message_id === "number" &&
            message.id <= message_id &&
            message.sender_id !== user_id &&
            message.unread_count > 0)
            ? { ...message, unread_count: Math.max(message.unread_count - 1, 0) }
            : message
        )
      );
      setRooms((current) =>
        current.map((room) =>
          room.id === room_id ? { ...room, unread_count: 0 } : room
        )
      );
    }
  });

  useEffect(() => {
    if (!activeRoomId || activeRoom?.id !== activeRoomId || !messages.length || !user || !isConnected) {
      return;
    }
    const lastForeignMessage = [...messages].reverse().find((message) => message.sender_id !== user.id);
    if (!lastForeignMessage || lastReadMessageIdRef.current === lastForeignMessage.id) {
      return;
    }
    if (send({ type: "read", message_id: lastForeignMessage.id })) {
      lastReadMessageIdRef.current = lastForeignMessage.id;
    }
  }, [messages, activeRoom, activeRoomId, user, send, isConnected]);

  async function handleSendMessage(payload, attachment) {
    if (!activeRoomId || !user) {
      return false;
    }
    setMessageError("");

    const clientMessageId = `client-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (attachment) {
      // After a lost echo, check the unique upload URL before retrying.
      if (attachment.retry) {
        const matches = item => item.sender_id === user.id && item.image_url === payload.image_url;
        if (messages.some(matches)) return true;
        const oldestLoaded = messages.find(item => Number.isInteger(item.id))?.id ?? 0;
        let cursor = null;
        do {
          const page = await fetchMessages(activeRoomId, cursor);
          if (attachment.signal.aborted) return false;
          const stored = page.items.find(matches);
          if (stored) {
            setMessages(current => current.some(item => item.id === stored.id) ? current : [...current, stored]);
            return true;
          }
          cursor = page.next_cursor;
        } while (cursor && cursor > oldestLoaded);
      }
      return sendImageAndWait({ type: "message", client_message_id: clientMessageId, ...payload });
    }
    const optimisticMessage = {
      id: clientMessageId,
      room_id: activeRoomId,
      sender_id: user.id,
      content: payload.content ?? null,
      message_type: payload.message_type,
      image_url: payload.image_url ?? null,
      file_url: payload.file_url ?? null,
      file_name: payload.file_name ?? null,
      created_at: new Date().toISOString(),
      sender: {
        id: user.id,
        nickname: user.nickname,
        profile_image: user.profile_image
      },
      unread_count: 1,
      client_message_id: clientMessageId
    };

    setMessages((current) => [...current, optimisticMessage]);
    setRooms((current) =>
      current.map((room) =>
        room.id === activeRoomId
          ? {
              ...room,
              last_message: optimisticMessage
            }
          : room
      )
    );

    const sent = send({ type: "message", client_message_id: clientMessageId, ...payload });
    if (!sent) {
      setMessages((current) => current.filter((message) => message.client_message_id !== clientMessageId));
      setMessageError("Message could not be sent. Please reconnect.");
    }
    return sent;
  }

  async function handleLogout() {
    await logout();
    clearToken();
    onLogoutSuccess();
  }

  async function handleCreateRoom() {
    const roomType = window.prompt("Enter room type: direct or group", "group");
    if (!roomType) {
      return;
    }
    const name = roomType === "group" ? window.prompt("Group name", "New Group") : null;
    const userIdsRaw = window.prompt("Enter participant IDs separated by commas", "");
    const userIds = userIdsRaw
      ? userIdsRaw
          .split(",")
          .map((value) => Number(value.trim()))
          .filter(Boolean)
      : [];

    const room = await createRoom({ room_type: roomType, name, user_ids: userIds });
    const updatedRooms = await fetchRooms();
    setRooms(updatedRooms);
    setSelectedMenu("rooms");
    setActiveRoomId(room.id);
  }

  async function handleStartDirectChat(targetUser) {
    if (!targetUser || !user || targetUser.id === user.id || isStartingDirectChat) {
      return;
    }

    setIsStartingDirectChat(true);
    try {
      const room = await createRoom({
        room_type: "direct",
        user_ids: [targetUser.id]
      });
      const updatedRooms = await fetchRooms();
      setRooms(updatedRooms);
      setActiveRoomId(room.id);
      setSelectedMenu("rooms");
    } finally {
      setIsStartingDirectChat(false);
    }
  }

  async function handleDeleteRoom(room) {
    if (!room) {
      return;
    }

    const confirmed = window.confirm(`Delete "${room.name || "this chat room"}"?`);
    if (!confirmed) {
      return;
    }

    try {
      await deleteRoom(room.id);
      setRooms((current) => current.filter((item) => item.id !== room.id));
      setNotifications((current) => current.filter((item) => item.room_id !== room.id));

      if (activeRoomId === room.id) {
        setActiveRoomId(null);
        setActiveRoom(null);
        setMessages([]);
        setMessageError("");
      }
    } catch (error) {
      console.error("Failed to delete room", error);
      setMessageError("Failed to delete room.");
    }
  }

  async function handleDeleteFriend(userToRemove) {
    if (!userToRemove) {
      return;
    }

    const confirmed = window.confirm(`Delete friend "${userToRemove.nickname || userToRemove.email || "this user"}"?`);
    if (!confirmed) {
      return;
    }

    try {
      await deleteFriend(userToRemove.id);
      const updatedUsers = await fetchUsers();
      setUsers(updatedUsers);
    } catch (error) {
      console.error("Failed to delete friend", error);
      setMessageError("Failed to delete friend.");
    }
  }

  function handleOpenSettings() {
    setSettingsTab("account");
    setProfileUploadError("");
    setIsSettingsOpen(true);
  }

  function handleCloseSettings() {
    setIsSettingsOpen(false);
    setIsProfilePreviewOpen(false);
    setProfileUploadError("");
  }

  function handleProfilePreviewOpen() {
    setIsProfilePreviewOpen(true);
  }

  function handleProfilePreviewClose() {
    setIsProfilePreviewOpen(false);
  }

  function handleProfileImagePickerOpen() {
    fileInputRef.current?.click();
  }

  async function handleProfileFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setProfileUploadError("Please choose an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProfileUploadError("Please upload an image smaller than 5MB.");
      return;
    }

    const previousImage = user?.profile_image || "";
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    objectUrlRef.current = previewUrl;
    setProfilePreviewUrl(previewUrl);
    setProfileUploadError("");
    setIsProfileUploading(true);
    setUser((current) => (current ? { ...current, profile_image: previewUrl } : current));

    try {
      const uploadResult = await uploadImage(file);
      const updatedUser = await updateProfileImage({
        profile_image: uploadResult.absolute_image_url || uploadResult.image_url
      });
      setUser(updatedUser);
      setUsers((current) => current.map((item) => (item.id === updatedUser.id ? updatedUser : item)));
      setRooms((current) =>
        current.map((room) => ({
          ...room,
          members: (room.members || []).map((member) =>
            member.id === updatedUser.id ? { ...member, profile_image: updatedUser.profile_image } : member
          )
        }))
      );
      setProfilePreviewUrl(updatedUser.profile_image || "");
    } catch (error) {
      console.error("Failed to update profile image", error);
      setProfileUploadError("Profile image could not be updated.");
      setUser((current) => (current ? { ...current, profile_image: previousImage || null } : current));
      setProfilePreviewUrl(previousImage);
    } finally {
      setIsProfileUploading(false);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    }
  }

  function renderSettingBody() {
    if (settingsTab === "chat") {
      return <ChatAppearance room={activeRoom} themes={themes} onSave={saveThemes} />;
    }
    if (settingsTab !== "account") {
      const currentTab = SETTINGS_TABS.find((item) => item.id === settingsTab);
      return (
        <section className="settings-placeholder-card">
          <h3>{currentTab?.label}</h3>
          <p>This category is ready for the next step. We kept the layout in place so future settings can slot in cleanly.</p>
        </section>
      );
    }

    const visibleProfileImage = user?.profile_image || profilePreviewUrl || "";

    return (
      <section className="settings-account-grid">
        <div className="settings-profile-block">
          <button
            className="settings-avatar-button"
            type="button"
            onClick={handleProfilePreviewOpen}
            title="View profile image"
          >
            {visibleProfileImage ? (
              <img className="settings-avatar-image" src={visibleProfileImage} alt={user?.nickname || "Profile"} />
            ) : (
              <span className="settings-avatar-fallback">{(user?.nickname || "M").slice(0, 1).toUpperCase()}</span>
            )}
          </button>
          <div className="settings-profile-copy">
            <strong>{user?.nickname || "Unknown user"}</strong>
            <span>{user?.email || "No email connected"}</span>
          </div>
          <div className="settings-profile-actions">
            <button className="settings-secondary-button" type="button" onClick={handleProfileImagePickerOpen}>
              {isProfileUploading ? "Uploading..." : "Change photo"}
            </button>
          </div>
          <input
            ref={fileInputRef}
            className="hidden-file-input"
            type="file"
            accept="image/*"
            onChange={handleProfileFileChange}
          />
          {profileUploadError && <div className="settings-inline-error">{profileUploadError}</div>}
        </div>

        <div className="settings-info-list">
          <div className="settings-info-card">
            <div className="settings-info-label">Account email</div>
            <div className="settings-info-value">{user?.email || "No email connected"}</div>
          </div>
          <div className="settings-info-card">
            <div className="settings-info-label">User ID</div>
            <div className="settings-info-value">{user?.id || "-"}</div>
          </div>
          <div className="settings-info-card">
            <div className="settings-info-label">ID search</div>
            <div className="settings-info-value">Allowed</div>
          </div>
          <div className="settings-info-card">
            <div className="settings-info-label">Basic profile</div>
            <div className="settings-info-value">{user?.nickname || "Profile not set"}</div>
          </div>
          <div className="settings-info-card muted">
            <div className="settings-info-label">Multi-profile</div>
            <div className="settings-info-value">Reserved for a future update</div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <main className="chat-shell" style={themeStyle(themes[activeRoom?.id] ?? themes.all)}>
        <Header user={user} unreadCount={unreadNotificationCount} onLogout={handleLogout} />
        <div className="chat-layout">
          <ChatRoomList
            rooms={rooms}
            activeRoomId={activeRoomId}
            onSelectRoom={setActiveRoomId}
            currentUser={user}
            users={users}
            isUsersLoading={isUsersLoading}
            isStartingDirectChat={isStartingDirectChat}
            onStartDirectChat={handleStartDirectChat}
            selectedMenu={selectedMenu}
            onSelectMenu={setSelectedMenu}
            unreadCount={unreadNotificationCount}
            onLogout={handleLogout}
            onCreateRoom={handleCreateRoom}
            onDeleteRoom={handleDeleteRoom}
            onDeleteFriend={handleDeleteFriend}
            onOpenSettings={handleOpenSettings}
          />
          <RoomPage
            room={activeRoom?.id === activeRoomId ? activeRoom : null}
            onBack={() => setActiveRoomId(null)}
            settingsOpen={isSettingsOpen}
            currentUser={user}
            messages={messages}
            socketConnected={isConnected}
            onSendMessage={handleSendMessage}
            messageError={messageError}
          />
        </div>
      </main>

      {isSettingsOpen && (
        <div className="settings-overlay" onClick={handleCloseSettings} role="presentation">
          <section className="settings-panel" onClick={(event) => event.stopPropagation()}>
            <div className="settings-panel-header">
              <div>
                <div className="eyebrow">Preferences</div>
                <h2>Settings</h2>
              </div>
              <button className="settings-close-button" type="button" onClick={handleCloseSettings} aria-label="Close settings">
                X
              </button>
            </div>

            <div className="settings-panel-body">
              <aside className="settings-nav">
                {SETTINGS_TABS.map((item) => (
                  <button
                    key={item.id}
                    className={`settings-nav-item ${settingsTab === item.id ? "active" : ""}`}
                    type="button"
                    onClick={() => setSettingsTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </aside>
              <div className="settings-content">
                {renderSettingBody()}
              </div>
            </div>
          </section>
        </div>
      )}

      {isProfilePreviewOpen && (
        <div className="profile-preview-overlay" onClick={handleProfilePreviewClose} role="presentation">
          <div className="profile-preview-modal" onClick={(event) => event.stopPropagation()}>
            <button
              className="profile-preview-close"
              type="button"
              aria-label="Close profile preview"
              onClick={handleProfilePreviewClose}
            >
              X
            </button>
            {user?.profile_image || profilePreviewUrl ? (
              <img
                className="profile-preview-image"
                src={user?.profile_image || profilePreviewUrl}
                alt={user?.nickname || "Profile preview"}
              />
            ) : (
              <div className="profile-preview-fallback">{(user?.nickname || "M").slice(0, 1).toUpperCase()}</div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
