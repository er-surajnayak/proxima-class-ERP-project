from __future__ import annotations

import unittest

from fastapi.testclient import TestClient

from app.main import app


class ChatboxApiTests(unittest.TestCase):
    """End-to-end tests for the Parent–Teacher Chatbox FastAPI endpoints."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)

    def test_directory_and_stats(self) -> None:
        dir_res = self.client.get("/api/v1/chatbox/directory")
        self.assertEqual(dir_res.status_code, 200)
        directory = dir_res.json()
        self.assertGreaterEqual(len(directory["students"]), 2)
        self.assertGreaterEqual(len(directory["teachers"]), 4)
        self.assertIn("PTM Request", directory["topics"])

        stats_res = self.client.get("/api/v1/chatbox/stats")
        self.assertEqual(stats_res.status_code, 200)
        stats = stats_res.json()
        self.assertGreaterEqual(stats["total_conversations"], 4)
        self.assertGreaterEqual(stats["online_teachers"], 1)

    def test_conversation_lifecycle_and_messaging(self) -> None:
        # Filter by student
        list_res = self.client.get(
            "/api/v1/chatbox/conversations", params={"student_id": "stu_101"}
        )
        self.assertEqual(list_res.status_code, 200)
        self.assertTrue(all(c["student"]["id"] == "stu_101" for c in list_res.json()))

        # Create a new conversation with auto-reply enabled
        create_res = self.client.post(
            "/api/v1/chatbox/conversations",
            json={
                "student_id": "stu_102",
                "teacher_id": "tch_205",
                "topic": "PTM Request",
                "subject_line": "Term 1 Academic Review Slot",
                "initial_message": "Could we book a PTM slot this Thursday?",
                "priority": "normal",
                "simulate_teacher_reply": True,
            },
        )
        self.assertEqual(create_res.status_code, 201)
        created = create_res.json()
        conv_id = created["id"]
        self.assertEqual(len(created["messages"]), 2)
        self.assertEqual(created["messages"][0]["sender_role"], "parent")
        self.assertEqual(created["messages"][1]["sender_role"], "teacher")

        # Send a follow-up message
        send_res = self.client.post(
            f"/api/v1/chatbox/conversations/{conv_id}/messages",
            json={
                "content": "3:30 PM works great, thank you!",
                "sender_role": "parent",
                "priority": "normal",
                "simulate_teacher_reply": True,
            },
        )
        self.assertEqual(send_res.status_code, 201)
        sent = send_res.json()
        msg_id = sent["message"]["id"]
        self.assertIsNotNone(sent["auto_reply"])

        # Edit and acknowledge message
        patch_msg_res = self.client.patch(
            f"/api/v1/chatbox/conversations/{conv_id}/messages/{msg_id}",
            json={"content": "3:30 PM works great for us, thank you!", "reaction": "Acknowledged"},
        )
        self.assertEqual(patch_msg_res.status_code, 200)
        self.assertEqual(patch_msg_res.json()["reaction"], "Acknowledged")
        self.assertIsNotNone(patch_msg_res.json()["edited_at"])

        # Pin and resolve conversation
        patch_conv_res = self.client.patch(
            f"/api/v1/chatbox/conversations/{conv_id}",
            json={"is_pinned": True, "status": "resolved", "mark_read": True},
        )
        self.assertEqual(patch_conv_res.status_code, 200)
        self.assertTrue(patch_conv_res.json()["is_pinned"])
        self.assertEqual(patch_conv_res.json()["status"], "resolved")

        # Soft-delete message
        del_res = self.client.delete(
            f"/api/v1/chatbox/conversations/{conv_id}/messages/{msg_id}"
        )
        self.assertEqual(del_res.status_code, 200)
        self.assertTrue(del_res.json()["is_deleted"])


if __name__ == "__main__":
    unittest.main()
