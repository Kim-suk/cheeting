import { useEffect, useState } from "react";
import { fetchCurrentUser } from "./api/auth";
import ChatPage from "./pages/ChatPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import { clearToken, getToken, setToken } from "./utils/storage";

export default function App() {
  const [route, setRoute] = useState({
    pathname: window.location.pathname,
    state: window.history.state || null
  });
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);

  function navigate(path, options = {}) {
    const { replace = false, state = null } = options;

    if (replace) {
      window.history.replaceState(state, "", path);
    } else {
      window.history.pushState(state, "", path);
    }

    setRoute({
      pathname: path,
      state
    });
  }

  function handleLogoutSuccess() {
    setUser(null);
    clearToken();
    navigate("/login", { replace: true });
  }

  function handleAuthenticated(nextUser) {
    setUser(nextUser);
  }

  useEffect(() => {
    function syncLocation() {
      setRoute({
        pathname: window.location.pathname,
        state: window.history.state || null
      });
    }

    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, []);

  useEffect(() => {
    if (window.location.pathname !== "/login") return;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const token = params.get("token");
    if (!token) return;

    window.history.replaceState(null, "", "/login");
    const expected = sessionStorage.getItem("oauth_state");
    sessionStorage.removeItem("oauth_state");
    if (expected && expected === params.get("state")) {
      setToken(token);
    } else {
      setRoute({ pathname: "/login", state: { message: "Please restart social login in this tab." } });
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrapAuth() {
      const token = getToken();

      if (!token) {
        if (active) {
          setUser(null);
          setAuthChecked(true);

          if (!["/login", "/signup"].includes(window.location.pathname)) {
            navigate("/login", { replace: true });
          }
        }
        return;
      }

      try {
        const me = await fetchCurrentUser();

        if (!active) {
          return;
        }

        setUser(me);
        setAuthChecked(true);

        if (["/", "/login", "/signup"].includes(window.location.pathname)) {
          navigate("/chat", { replace: true });
        }
      } catch {
        if (!active) {
          return;
        }

        clearToken();
        setUser(null);
        setAuthChecked(true);
        navigate("/login", { replace: true });
      }
    }

    bootstrapAuth();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authChecked) {
      return;
    }

    if (user && ["/", "/login", "/signup"].includes(route.pathname)) {
      navigate("/chat", { replace: true });
      return;
    }

    if (!user && !["/login", "/signup"].includes(route.pathname)) {
      navigate("/login", { replace: true });
    }
  }, [route.pathname, user, authChecked]);

  if (!authChecked) {
    return (
      <main className="auth-page">
        <section className="auth-shell loading-shell">
          인증 상태를 확인하는 중입니다.
        </section>
      </main>
    );
  }

  if (route.pathname === "/signup") {
    return <SignupPage onNavigate={navigate} />;
  }

  if (route.pathname === "/chat" && user) {
    return <ChatPage currentUser={user} onLogoutSuccess={handleLogoutSuccess} />;
  }

  return (
    <LoginPage
      onNavigate={navigate}
      onAuthenticated={handleAuthenticated}
      routeState={route.state}
    />
  );
}