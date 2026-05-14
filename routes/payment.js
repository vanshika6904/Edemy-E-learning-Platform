const express = require("express");
const router = express.Router();
const razorpay = require("../config/razorpay");
const crypto = require("crypto");

function razorpayErrMessage(err) {
  if (!err || typeof err !== "object") return String(err);
  if (err.message) return err.message;
  const e = err.error;
  if (typeof e === "string") return e;
  if (e && typeof e === "object") {
    return e.description || e.reason || e.code || JSON.stringify(e);
  }
  return "Order creation failed";
}

// CREATE ORDER
router.post("/create-order", async (req, res) => {
  try {
    const rupees = Number(req.body.amount);
    if (!Number.isFinite(rupees) || rupees <= 0) {
      return res.status(400).json({ error: "Invalid or missing amount" });
    }

    const amountPaise = Math.round(rupees * 100);
    if (amountPaise < 100) {
      return res
        .status(400)
        .json({ error: "Amount must be at least ₹1 (Razorpay minimum)" });
    }

    const options = {
      amount: amountPaise,
      currency: "INR",
      receipt: "order_rcptid_" + Date.now(),
    };

    const order = await razorpay.orders.create(options);

    res.json(order);
  } catch (error) {
    const msg = razorpayErrMessage(error);
    console.error("create-order error:", msg, error);
    res.status(500).json({ error: msg });
  }
});

// VERIFY PAYMENT
router.post("/verify-payment", async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body;

  if (!razorpay_payment_id) {
    return res.status(400).json({ success: false, message: "Missing razorpay_payment_id" });
  }

  // Standard path: HMAC matches Razorpay's signature (requires order-based checkout).
  if (razorpay_order_id && razorpay_signature) {
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    if (expectedSignature === razorpay_signature) {
      return res.json({ success: true });
    }
    return res.status(400).json({ success: false, message: "Invalid signature" });
  }

  // Callback often only includes payment_id when Checkout was opened without a valid order_id
  // (undefined fields are dropped by JSON.stringify on the client).
  try {
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    const ok =
      payment.status === "authorized" || payment.status === "captured";
    if (!ok) {
      return res
        .status(400)
        .json({ success: false, message: "Payment not completed" });
    }
    return res.json({ success: true });
  } catch (err) {
    console.error("verify-payment fetch error:", err.message || err);
    return res.status(400).json({ success: false, message: "Verification failed" });
  }
});

module.exports = router;