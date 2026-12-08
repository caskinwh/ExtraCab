"""Serve the storefront and create Payfast hosted payment sessions."""

import hashlib
import hmac
import json
import os
import re
import sqlite3
import uuid
from contextlib import closing
from decimal import Decimal, InvalidOperation
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.parse import parse_qsl, urlencode, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("EXTRACAB_ORDER_DB", ROOT / "orders.sqlite3"))
MODE = os.environ.get("PAYFAST_MODE")
ORIGIN = os.environ.get("EXTRACAB_PUBLIC_ORIGIN", "").rstrip("/")
MERCHANT_ID = os.environ.get("PAYFAST_MERCHANT_ID", "")
MERCHANT_KEY = os.environ.get("PAYFAST_MERCHANT_KEY", "")
PASSPHRASE = os.environ.get("PAYFAST_PASSPHRASE", "")
PAYFAST_HOST = "sandbox.payfast.co.za" if MODE == "sandbox" else "www.payfast.co.za"
DELIVERY_CENTS = 30_000
PRICES = {"standard": 350_000, "luxury": 500_000}
FITMENTS = {
    "ranger-t6-2012", "ranger-next-gen-2023", "hilux-8th-gen-2016", "hilux-9th-gen-2026",
    "isuzu-kb-d-max-2013", "isuzu-d-max-2022",
    # Older carts can still be checked out with their original fitment IDs.
    "ranger-supercab-2016", "hilux-xtra-cab", "d-max-extended-cab",
}
PROVINCES = {
    "Eastern Cape", "Free State", "Gauteng", "KwaZulu-Natal", "Limpopo",
    "Mpumalanga", "North West", "Northern Cape", "Western Cape",
}
DETAIL_LIMITS = {
    "name": 100, "email": 150, "phone": 30, "street": 140, "suburb": 100,
    "city": 100, "province": 30, "postal": 4, "vehicle": 250,
}


def configured():
    origin = urlsplit(ORIGIN)
    return bool(
        MODE in {"sandbox", "live"} and MERCHANT_ID and MERCHANT_KEY
        and origin.scheme == "https" and origin.hostname
        and not (origin.path or origin.query or origin.fragment or origin.username)
        and (MODE == "sandbox" or PASSPHRASE)
    )


def sign(fields):
    pairs = [(key, value.strip()) for key, value in fields if value.strip()]
    if PASSPHRASE:
        pairs.append(("passphrase", PASSPHRASE))
    return hashlib.md5(urlencode(pairs).replace("~", "%7E").encode()).hexdigest()


def checkout_order(data):
    if not isinstance(data, dict) or not isinstance(data.get("details"), dict):
        raise ValueError
    items = data.get("items")
    if not isinstance(items, list) or not 1 <= len(items) <= len(FITMENTS) * len(PRICES):
        raise ValueError
    order_items = {}
    for item in items:
        if not isinstance(item, dict):
            raise ValueError
        fitment = item.get("fitment")
        variant = item.get("variant")
        quantity = item.get("quantity")
        if (
            not isinstance(fitment, str) or fitment not in FITMENTS
            or not isinstance(variant, str) or variant not in PRICES or (fitment, variant) in order_items
            or type(quantity) is not int or not 1 <= quantity <= 100
        ):
            raise ValueError
        order_items[fitment, variant] = quantity

    details = {}
    for field, limit in DETAIL_LIMITS.items():
        value = data["details"].get(field, "")
        if not isinstance(value, str) or len(value) > limit or (field != "suburb" and not value.strip()):
            raise ValueError
        details[field] = value.strip()
    if (
        details["province"] not in PROVINCES
        or not re.fullmatch(r"[0-9]{4}", details["postal"])
        or not re.fullmatch(r"[^\s@]+@[^\s@]+", details["email"])
        or not 7 <= sum(character.isdigit() for character in details["phone"]) <= 15
    ):
        raise ValueError
    amount = DELIVERY_CENTS + sum(PRICES[variant] * count for (_, variant), count in order_items.items())
    lines = [
        {"fitment": fitment, "variant": variant, "quantity": quantity}
        for (fitment, variant), quantity in order_items.items()
    ]
    return lines, details, amount


def verified_notification(pairs, amount):
    data = dict(pairs)
    allowed_fields = [(key, value) for key, value in pairs if key != "signature"]
    if len(data) != len(pairs) or not hmac.compare_digest(data.get("signature", ""), sign(allowed_fields)):
        return False
    try:
        if (
            data.get("merchant_id") != MERCHANT_ID
            or data.get("payment_status") != "COMPLETE"
            or not data.get("pf_payment_id")
            or Decimal(data.get("amount_gross", "")) != Decimal(amount) / 100
        ):
            return False
    except InvalidOperation:
        return False
    request = Request(
        f"https://{PAYFAST_HOST}/eng/query/validate",
        data=urlencode(allowed_fields).replace("~", "%7E").encode(),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    with urlopen(request, timeout=12) as response:
        return response.read(64).strip() == b"VALID"


class Storefront(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "site"), **kwargs)

    def json_response(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self):
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= 16_384:
            raise ValueError
        return self.rfile.read(size).decode()

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/checkout/config":
            self.json_response(200, {"mode": MODE if configured() else None})
            return
        match = re.fullmatch(r"/api/checkout/orders/([0-9a-f]{32})", path)
        if match:
            with closing(sqlite3.connect(DATABASE)) as db:
                order = db.execute(
                    "SELECT payment_id, mode FROM orders WHERE id = ?", (match[1],)
                ).fetchone()
            if not order:
                self.json_response(404, {"error": "Order not found."})
            else:
                self.json_response(200, {"paid": bool(order[0]), "mode": order[1]})
            return
        super().do_GET()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path == "/api/newsletter/subscribe":
            self.subscribe()
            return
        if path not in {"/api/checkout/payfast", "/api/checkout/payfast/notify"}:
            self.json_response(404, {"error": "Page not found."})
            return
        if not configured():
            self.json_response(503, {"error": "Online payment is currently unavailable."})
            return
        try:
            body = self.read_body()
            if path.endswith("/notify"):
                self.notify(parse_qsl(body, keep_blank_values=True, strict_parsing=True))
            else:
                if self.headers.get("Origin") != ORIGIN or self.headers.get_content_type() != "application/json":
                    self.json_response(403, {"error": "Open checkout from the Extra Cab storefront."})
                    return
                self.start_payment(json.loads(body))
        except (ValueError, TypeError):
            self.json_response(400, {"error": "Check your cart, contact and delivery details and try again."})
        except (sqlite3.Error, URLError, TimeoutError):
            self.json_response(503, {"error": "Payment is temporarily unavailable. Please try again."})

    def subscribe(self):
        if not ORIGIN:
            self.json_response(503, {"error": "Newsletter signup is temporarily unavailable."})
            return
        if self.headers.get("Origin") != ORIGIN or self.headers.get_content_type() != "application/json":
            self.json_response(403, {"error": "Open the signup from the Extra Cab storefront."})
            return
        try:
            data = json.loads(self.read_body())
            raw_email = data.get("email") if isinstance(data, dict) else None
            email = raw_email.strip().lower() if isinstance(raw_email, str) else ""
            if (
                len(email) > 254 or not re.fullmatch(r"[^\s@<>]+@[^\s@.<>]+(?:\.[^\s@.<>]+)+", email)
                or data.get("consent") is not True
            ):
                raise ValueError
            with closing(sqlite3.connect(DATABASE)) as db, db:
                db.execute(
                    """INSERT INTO newsletter_subscribers (email, offer)
                       VALUES (?, ?) ON CONFLICT(email) DO NOTHING""",
                    (email, "first-order-10-percent-v1"),
                )
        except ValueError:
            self.json_response(400, {"error": "Enter a valid email and consent to subscribe."})
            return
        except sqlite3.Error:
            self.json_response(503, {"error": "Newsletter signup is temporarily unavailable."})
            return
        self.json_response(200, {"subscribed": True})

    def start_payment(self, data):
        items, details, amount = checkout_order(data)
        order_id = uuid.uuid4().hex
        design = "&design=editorial" if data.get("editorial") is True else ""
        fields = {
            "merchant_id": MERCHANT_ID, "merchant_key": MERCHANT_KEY,
            "return_url": f"{ORIGIN}/checkout/?payment=return&order={order_id}{design}",
            "cancel_url": f"{ORIGIN}/checkout/?payment=cancel&order={order_id}{design}",
            "notify_url": f"{ORIGIN}/api/checkout/payfast/notify",
            "m_payment_id": order_id, "amount": f"{Decimal(amount) / 100:.2f}",
            "item_name": "Extra Cab rear seat kit order",
        }
        # Payfast's shared sandbox account accepts unsigned test requests.
        # Live configuration always requires a private passphrase.
        if MODE == "live" or PASSPHRASE:
            fields["signature"] = sign(fields.items())
        with closing(sqlite3.connect(DATABASE)) as db, db:
            db.execute(
                "INSERT INTO orders (id, items, details, amount, mode) VALUES (?, ?, ?, ?, ?)",
                (order_id, json.dumps(items), json.dumps(details), amount, MODE),
            )
        self.json_response(200, {"url": f"https://{PAYFAST_HOST}/eng/process", "fields": fields})

    def notify(self, pairs):
        data = dict(pairs)
        order_id = data.get("m_payment_id")
        with closing(sqlite3.connect(DATABASE)) as db:
            order = db.execute("SELECT amount FROM orders WHERE id = ? AND mode = ?", (order_id, MODE)).fetchone()
            if not order or not verified_notification(pairs, order[0]):
                self.json_response(400, {"error": "Payment notification could not be verified."})
                return
            with db:
                db.execute(
                    "UPDATE orders SET payment_id = ? WHERE id = ? AND payment_id IS NULL",
                    (data["pf_payment_id"], order_id),
                )
        self.json_response(200, {"received": True})


if __name__ == "__main__":
    os.umask(0o077)
    with closing(sqlite3.connect(DATABASE)) as database, database:
        database.execute(
            """CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY, items TEXT NOT NULL, details TEXT NOT NULL,
                amount INTEGER NOT NULL, mode TEXT NOT NULL, payment_id TEXT UNIQUE
            )"""
        )
        database.execute(
            """CREATE TABLE IF NOT EXISTS newsletter_subscribers (
                email TEXT PRIMARY KEY, offer TEXT NOT NULL,
                subscribed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )"""
        )
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "3000"))), Storefront).serve_forever()
