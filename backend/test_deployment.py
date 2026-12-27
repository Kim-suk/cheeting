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
from sqlalchemy import create_engine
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
            from app.main import app, Base
        Base.metadata.create_all(engine)
        # Skip the PostgreSQL-only startup DDL.
        cls.client = TestClient(app)
        cls.addClassCleanup(cls.client.close)
        cls.addClassCleanup(engine.dispose)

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
        with c.websocket_connect(path, headers={"Origin": self.origin}) as ws:
            self.assertEqual(ws.receive_json()["type"], "presence")
            ws.send_json({"type": "message", "content": "hello"})
            self.assertEqual(ws.receive_json()["message"]["content"], "hello")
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
