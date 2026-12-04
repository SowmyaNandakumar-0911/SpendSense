"""Backend tests. Run with: python -m unittest discover -s tests -v

Claude is mocked, so no API key or network access is needed.
"""
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import ai_service  # noqa: E402
from app import app  # noqa: E402

VALID_INSIGHT_BODY = {
    "month": "2026-12",
    "currency": "INR",
    "income": 60000,
    "budgets": {"Rent": 15000, "Food": 5000},
    "expenses": [
        {"date": "2026-12-01", "description": "Rent", "category": "Rent", "amount": 15000},
        {"date": "2026-12-02", "description": "Swiggy", "category": "Food", "amount": 6000},
        {"date": "2026-12-03", "description": "SIP", "category": "Savings", "amount": 5000},
    ],
}


class ApiTestBase(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        patcher = mock.patch.dict(
            os.environ,
            {"ANTHROPIC_API_KEY": "test-key", "CATEGORIZE_MODEL": "cat-model", "INSIGHT_MODEL": "ins-model"},
        )
        patcher.start()
        self.addCleanup(patcher.stop)


class PageAndHealthTests(ApiTestBase):
    def test_index_served(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"SpendSense", response.data)
        self.assertNotIn(b"test-key", response.data)

    def test_health_reports_configuration(self):
        self.assertTrue(self.client.get("/api/health").get_json()["ai_configured"])
        with mock.patch.dict(os.environ, {"ANTHROPIC_API_KEY": ""}):
            self.assertFalse(self.client.get("/api/health").get_json()["ai_configured"])

    def test_static_modules_served(self):
        for name in ("main.js", "ai.js", "charts.js", "calc.js"):
            self.assertEqual(self.client.get(f"/static/js/{name}").status_code, 200, name)


class CategorizeTests(ApiTestBase):
    def post(self, body):
        return self.client.post("/api/categorize", json=body)

    def test_returns_category_and_uses_categorize_model(self):
        with mock.patch.object(ai_service, "_call_claude", return_value="Food") as call:
            response = self.post({"description": "Swiggy dinner", "amount": 450})
        self.assertEqual(response.get_json(), {"category": "Food"})
        self.assertEqual(call.call_args.kwargs["model"], "cat-model")

    def test_unknown_reply_falls_back_to_others(self):
        with mock.patch.object(ai_service, "_call_claude", return_value="Groceries maybe"):
            self.assertEqual(self.post({"description": "x"}).get_json()["category"], "Others")

    def test_parse_category_variants(self):
        self.assertEqual(ai_service.parse_category("  transport.\n"), "Transport")
        self.assertEqual(ai_service.parse_category("Category: Health"), "Health")
        self.assertEqual(ai_service.parse_category("Food or Shopping"), "Others")

    def test_validation_errors(self):
        self.assertEqual(self.post({"description": "   "}).status_code, 400)
        self.assertEqual(self.post({"amount": 5}).status_code, 400)
        self.assertEqual(self.post({"description": "x", "amount": -5}).status_code, 400)
        self.assertEqual(self.post({"description": "x", "amount": "abc"}).status_code, 400)
        bad_json = self.client.post("/api/categorize", data="nope", content_type="application/json")
        self.assertEqual(bad_json.status_code, 400)

    def test_missing_key_gives_clear_503(self):
        with mock.patch.dict(os.environ, {"ANTHROPIC_API_KEY": ""}):
            response = self.post({"description": "Uber ride"})
        self.assertEqual(response.status_code, 503)
        self.assertIn("ANTHROPIC_API_KEY", response.get_json()["error"])

    def test_missing_model_gives_clear_503(self):
        with mock.patch.dict(os.environ, {"CATEGORIZE_MODEL": ""}):
            response = self.post({"description": "Uber ride"})
        self.assertEqual(response.status_code, 503)
        self.assertIn("CATEGORIZE_MODEL", response.get_json()["error"])


class InsightsTests(ApiTestBase):
    def post(self, body):
        return self.client.post("/api/insights", json=body)

    def test_returns_parsed_insights_and_uses_insight_model(self):
        reply = '```json\n{"summary": "Food is over.", "insights": ["a", "b"], "tips": ["c"]}\n```'
        with mock.patch.object(ai_service, "_call_claude", return_value=reply) as call:
            response = self.post(VALID_INSIGHT_BODY)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json(), {"summary": "Food is over.", "insights": ["a", "b"], "tips": ["c"]}
        )
        self.assertEqual(call.call_args.kwargs["model"], "ins-model")

    def test_model_receives_preaggregated_totals(self):
        with mock.patch.object(ai_service, "_call_claude", return_value='{"summary": "ok"}') as call:
            self.post(VALID_INSIGHT_BODY)
        sent = call.call_args.kwargs["user_text"]
        self.assertIn('"total_spent_excluding_savings": 21000.0', sent)
        self.assertIn('"total_saved": 5000.0', sent)
        self.assertIn('"remaining_balance": 34000.0', sent)

    def test_unparseable_reply_is_a_502(self):
        with mock.patch.object(ai_service, "_call_claude", return_value="sorry, no JSON"):
            self.assertEqual(self.post(VALID_INSIGHT_BODY).status_code, 502)

    def test_validation_errors(self):
        self.assertEqual(self.post({**VALID_INSIGHT_BODY, "expenses": []}).status_code, 400)
        self.assertEqual(self.post({**VALID_INSIGHT_BODY, "month": "December"}).status_code, 400)
        self.assertEqual(self.post({**VALID_INSIGHT_BODY, "currency": "XYZ"}).status_code, 400)
        self.assertEqual(self.post({**VALID_INSIGHT_BODY, "budgets": []}).status_code, 400)
        bad_category = [{"date": "2026-12-01", "category": "Crypto", "amount": 5}]
        self.assertEqual(self.post({**VALID_INSIGHT_BODY, "expenses": bad_category}).status_code, 400)
        too_many = [VALID_INSIGHT_BODY["expenses"][0]] * (ai_service.MAX_EXPENSES + 1)
        self.assertEqual(self.post({**VALID_INSIGHT_BODY, "expenses": too_many}).status_code, 400)

    def test_missing_key_gives_503(self):
        with mock.patch.dict(os.environ, {"ANTHROPIC_API_KEY": ""}):
            self.assertEqual(self.post(VALID_INSIGHT_BODY).status_code, 503)


if __name__ == "__main__":
    unittest.main()

