import supabaseAdmin from "../supabase/supabaseAdmin";
import { stripe } from "../stripe";

/**
 * Retrieves or creates the Stripe customer for a verified user.
 * Server-only: uses the service role so it does not depend on the public
 * key being allowed to read or write `profile`.
 */
export const createOrRetrieveCustomer = async (userId: string, email: string): Promise<string> => {
  const { data, error } = await supabaseAdmin.from("profile").select("stripe_customer").eq("id", userId).single();
  if (error) throw new Error("Supabase fetch error: " + error.message);

  if (data?.stripe_customer) return data.stripe_customer;

  const customer = await stripe.customers.create({ email, metadata: { userId } });

  const { error: updateError } = await supabaseAdmin.from("profile").update({ stripe_customer: customer.id }).eq("id", userId);
  if (updateError) throw new Error("Supabase update error: " + updateError.message);

  return customer.id;
};
