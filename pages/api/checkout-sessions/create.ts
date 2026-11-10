import { NextApiRequest, NextApiResponse } from "next";
import { stripe } from "@/lib/stripe";
import { createOrRetrieveCustomer } from "@/lib/createStripeCustomer";
import { requireUser } from "lib/auth/server";

/**
 * Creates a Stripe Checkout session for the signed-in user.
 * The user ID and email come from the verified session, not the body.
 */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  const priceId = req.body?.priceId;
  if (typeof priceId !== "string" || !priceId.startsWith("price_")) {
    return res.status(400).json({ error: "A valid priceId is required" });
  }

  try {
    const price = await stripe.prices.retrieve(priceId);
    if (!price.active) return res.status(400).json({ error: "This price is not available" });

    const customerId = await createOrRetrieveCustomer(user.id, user.email);
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: price.recurring ? "subscription" : "payment",
      line_items: [{ price: priceId, quantity: 1 }],
      customer: customerId,
      client_reference_id: user.id,
      metadata: { userId: user.id },
      ...(price.recurring ? { subscription_data: { metadata: { userId: user.id } } } : {}),
      success_url: `${baseUrl}/success`,
      cancel_url: `${baseUrl}/cancel`,
    });

    return res.status(200).json({ sessionId: session.id });
  } catch (err) {
    console.error("Stripe session creation error:", (err as Error).message);
    return res.status(500).json({ error: "Something went wrong creating the session" });
  }
};

export default handler;
