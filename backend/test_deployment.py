"""Run from backend with python test_deployment.py. No external DB or API calls."""
import os
import secrets
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import httpx
import yaml
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.pool import StaticPool

from app.core.config import Settings


class Deployment(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        api, web = yaml.safe_load(Path("../render.yaml").read_text())["services"]
        env = {v["key"]: v.get("value", secrets.token_hex(32)) for v in api["envVars"]}
        env.update(DATABASE_URL="sqlite://", SUPABASE_URL="https://storage.example.org")
        cls.env = env
        cls.origin = env["FRONTEND_URL"]
        assert web["envVars"] == [{"key": "VITE_BACKEND_URL", "value": env["BACKEND_URL"]}]
        with patch.dict(os.environ, env, clear=True):
            settings = Settings(_env_file=None)
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        with patch("app.core.config.get_settings", return_value=settings), patch("sqlalchemy.create_engine", return_value=engine):
            from app.main import app
            from app.db.database import Base
        Base.metadata.create_all(engine)
        cls.engine = engine
        cls.client = cls.enterClassContext(TestClient(app))

    def test_startup_refuses_missing_schema_without_writes(self):
        from app.main import app

        empty = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        self.addCleanup(empty.dispose)
        with empty.begin() as connection:
            connection.exec_driver_sql("CREATE TABLE users (id INTEGER PRIMARY KEY)")

        @event.listens_for(empty, "before_cursor_execute")
        def read_only(conn, cursor, statement, parameters, context, executemany):
            self.assertIn(statement.strip().split()[0].upper(), {"SELECT", "PRAGMA"})

        with patch("app.main.engine", empty), self.assertRaisesRegex(RuntimeError, "users.password_hash"):
            with TestClient(app):
                self.fail("An incomplete schema must prevent startup")

    def test_request_failure_rolls_back_and_closes(self):
        from app.db.session import get_db

        dependency = get_db()
        session = next(dependency)
        session.connection().exec_driver_sql("SELECT 1")
        with patch.object(session, "rollback", wraps=session.rollback) as rollback, \
                patch.object(session, "close", wraps=session.close) as close:
            with self.assertRaisesRegex(ValueError, "request failed"):
                dependency.throw(ValueError("request failed"))
            rollback.assert_called_once()
            close.assert_called_once()
        self.assertFalse(session.in_transaction())

    def test_config(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(Settings(_env_file=None).backend_url, "http://localhost:8000")
            with self.assertRaisesRegex(ValueError, "DATABASE_URL"):
                Settings(_env_file=None, render=True)
        with patch.dict(os.environ, self.env, clear=True):
            with self.assertRaisesRegex(ValueError, "SECRET_KEY"):
                Settings(_env_file=None, secret_key="change-me")
            with self.assertRaisesRegex(ValueError, "GOOGLE_REDIRECT_URI"):
                Settings(_env_file=None, google_redirect_uri="https://example.org/callback")

    def test_cors(self):
        for origin in (self.origin, "http://localhost:5173", "https://unknown.example"):
            r = self.client.options("/api/auth/login", headers={
                "Origin": origin, "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type",
            })
            allowed = origin != "https://unknown.example"
            self.assertEqual(r.status_code, 200 if allowed else 400)
            self.assertEqual(r.headers.get("access-control-allow-origin"), origin if allowed else None)

    def test_social(self):
        profiles = {"google": {"sub": "g", "email": "g@example.org"},
                    "naver": {"response": {"id": "n"}}, "kakao": {"id": 42}}
        for provider, profile in profiles.items():
            path = "/api/auth/" + provider
            r = self.client.get(path, headers={"Origin": self.origin})
            self.assertEqual(r.headers["access-control-allow-origin"], self.origin)
            params = parse_qs(urlsplit(r.json()["auth_url"]).query)
            expected = self.env["BACKEND_URL"] + path + "/redirect"
            self.assertEqual(params["redirect_uri"], [expected])
            self.assertEqual(self.client.get(path + "/redirect?code=x&state=bad").status_code, 400)
            query = {"code": "test", "state": params["state"][0]}
            with patch("app.services.auth_service.AuthService._request_oauth_token",
                       return_value={"access_token": "mock"}) as exchange, patch(
                "app.services.auth_service.AuthService._request_oauth_user_info", return_value=profile
            ):
                r = self.client.get(path + "/redirect", params=query, follow_redirects=False)
                self.assertEqual(exchange.call_args.kwargs["data"]["redirect_uri"], expected)
                location = r.headers["location"]
                self.assertTrue(location.startswith(self.origin + "/login#"))
                result = parse_qs(urlsplit(location).fragment)
                self.assertEqual(result["state"], params["state"])
                self.assertIn("token", result)
                self.assertIn("access_token", self.client.get(path + "/callback", params=query).json())

    def test_gif_search_and_history(self):
        from app.api.upload import settings

        c = self.client
        accounts = []
        for name in ("reader", "sender"):
            r = c.post("/api/auth/signup", json={
                "nickname": name, "email": name + "@example.org", "password": secrets.token_hex(10),
            })
            self.assertEqual(r.status_code, 200)
            accounts.append(r.json())
        reader, sender = accounts
        receive = {"Authorization": "Bearer " + reader["access_token"]}
        send = {"Authorization": "Bearer " + sender["access_token"]}
        search = "/api/upload/gifs?q=welcome"
        self.assertEqual(c.get(search).status_code, 401)
        with patch.object(settings, "giphy_api_key", ""):
            self.assertEqual(c.get(search, headers=send).status_code, 503)

        gif = "https://media.example.org/sample.gif"
        result = {"data": [{"id": "sample", "images": {
            "original": {"url": gif}, "fixed_height": {"url": gif},
        }}]}
        request = httpx.Request("GET", "https://api.giphy.com/v1/gifs/search")
        for status, expected in ((403, 502), (429, 429), (200, 200)):
            response = httpx.Response(status, request=request, json=result)
            with patch("httpx.AsyncClient.get", return_value=response) as upstream:
                r = c.get(search, headers=send)
                self.assertEqual(r.status_code, expected)
                self.assertNotIn(settings.giphy_api_key, r.text)
                self.assertEqual(upstream.call_args.kwargs["params"]["q"], "welcome")
                self.assertEqual(upstream.call_args.kwargs["params"]["limit"], 20)
        self.assertEqual(r.json(), result)
        room = {"room_type": "direct", "user_ids": [reader["user"]["id"]]}
        room_id = c.post("/api/rooms", headers=send, json=room).json()["id"]
        path = f"/ws/chat/{room_id}?token="
        with c.websocket_connect(path + sender["access_token"], headers={"Origin": self.origin}) as ws:
            ws.receive_json()
            ws.send_json({"type": "message", "message_type": "image",
                          "image_url": r.json()["data"][0]["images"]["original"]["url"]})
            sent = ws.receive_json()["message"]
            self.assertEqual(sent["image_url"], gif)
            self.assertEqual(sent["unread_count"], 1)

        # Reopening a direct conversation should return the original room and saved message.
        self.assertEqual(c.post("/api/rooms", headers=send, json=room).json()["id"], room_id)
        history = f"/api/rooms/{room_id}/messages"
        saved = c.get(history, headers=receive).json()["items"]
        self.assertEqual([m["image_url"] for m in saved], [gif])
        notices = c.get("/api/notifications", headers=receive).json()
        self.assertEqual(notices[0]["message_id"], sent["id"])
        self.assertFalse(notices[0]["is_read"])
        with c.websocket_connect(path + reader["access_token"], headers={"Origin": self.origin}) as ws:
            ws.receive_json()
            ws.send_json({"type": "read", "message_id": sent["id"]})
            self.assertEqual(ws.receive_json()["read_message_ids"], [sent["id"]])
        self.assertEqual(c.get(history, headers=send).json()["items"][0]["unread_count"], 0)
        self.assertTrue(c.get("/api/notifications", headers=receive).json()[0]["is_read"])

    def test_chat_and_upload(self):
        c = self.client
        for name in ("first", "second"):
            data = dict(nickname=name, email=name + "@example.org", password=secrets.token_hex(10))
            signup = c.post("/api/auth/signup", json=data)
            self.assertEqual(signup.status_code, 200)
        token = c.post("/api/auth/login", json=data).json()["access_token"]
        headers = {"Authorization": "Bearer " + token}
        self.assertEqual(c.get("/api/auth/me", headers=headers).status_code, 200)
        friend = c.get("/api/auth/users", headers=headers).json()[0]["id"]
        room = c.post("/api/rooms", headers=headers, json={"room_type": "direct", "user_ids": [friend]})
        path = f"/ws/chat/{room.json()['id']}?token={token}"
        checked_out = set()

        def checkout(connection, record, proxy):
            checked_out.add(record)

        def checkin(connection, record):
            checked_out.discard(record)

        for name, listener in (("checkout", checkout), ("checkin", checkin)):
            event.listen(self.engine, name, listener)
            self.addCleanup(event.remove, self.engine, name, listener)

        with c.websocket_connect(path, headers={"Origin": self.origin}) as ws:
            self.assertEqual(ws.receive_json()["type"], "presence")
            self.assertFalse(checked_out, "Idle socket holds an authentication transaction")
            ws.send_json({"type": "message", "content": "hello"})
            self.assertEqual(ws.receive_json()["message"]["content"], "hello")
            self.assertFalse(checked_out, "Message serialization held a connection open")
            for kind, filename, mime in (("image", "a.png", "image/png"), ("file", "a.txt", "text/plain")):
                files = {"file": (filename, b"sample", mime)}
                url = "/api/upload/" + kind
                self.assertEqual(c.post(url, files=files).status_code, 401)
                response = httpx.Response(200, request=httpx.Request("POST", "https://storage.example.org"))
                with patch("httpx.AsyncClient.post", return_value=response) as upload:
                    r = c.post(url, headers=headers, files=files)
                    self.assertIn("/object/chat-uploads/", upload.call_args.args[0])
                    key = kind + "_url"
                    asset = r.json()[key]
                    self.assertIn("/object/public/chat-uploads/", asset)
                    ws.send_json({"type": "message", "message_type": kind, key: asset, "file_name": filename})
                    self.assertEqual(ws.receive_json()["message"][key], asset)


if __name__ == "__main__":
    unittest.main(verbosity=2)
