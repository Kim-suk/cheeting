import client from "./client";

export async function fetchGoogleAuthUrl() {
  const { data } = await client.get("/auth/google");
  return data;
}

export async function fetchKakaoAuthUrl() {
  const { data } = await client.get("/auth/kakao");
  return data;
}

export async function fetchNaverAuthUrl() {
  const { data } = await client.get("/auth/naver");
  return data;
}

export async function signup(payload) {
  const { data } = await client.post("/auth/signup", payload);
  return data;
}

export async function login(payload) {
  const { data } = await client.post("/auth/login", payload);
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await client.get("/auth/me");
  return data;
}

export async function updateProfileImage(payload) {
  const { data } = await client.patch("/auth/me/profile-image", payload);
  return data;
}

export async function fetchUsers() {
  const { data } = await client.get("/auth/users");
  return data;
}

export async function deleteFriend(userId) {
  const { data } = await client.delete(`/auth/users/${userId}`);
  return data;
}

export async function getMe() {
  return fetchCurrentUser();
}

export async function logout() {
  const { data } = await client.post("/auth/logout");
  return data;
}
